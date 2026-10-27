"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { JerseyGraphic } from "@/components/ui/JerseyGraphic";
import { Badge } from "@/components/ui/Badge";
import { SizeGuideModal } from "./SizeGuideModal";
import { DeliveryTimeline } from "./DeliveryTimeline";
import { PlusIcon, MinusIcon, CartIcon, ArrowRightIcon } from "@/components/ui/Icons";
import { addToCart, closeCart } from "@/cart/store";
import {
  CAT_SLUG,
  effectivePrice,
  formatPrice,
  galleryImages,
  isOnSale,
  PATCH_OPTIONS,
  PERSONALIZATION_EUR,
  salePercent,
  SHIRT_NAME_MAX,
  sanitizeShirtName,
  sanitizeShirtNumber,
  sizeInStock,
  type Jersey,
  type PatchId,
} from "@/data/catalog";
import { cn } from "@/lib/cn";

type View = "front" | "back" | "detail";
const VIEWS: View[] = ["front", "back", "detail"];
const KIT_KEYS = ["home", "away", "third", "fourth"] as const;

export function ProductDetail({ jersey }: { jersey: Jersey }) {
  const t = useTranslations("pdp");
  const tprod = useTranslations("product");
  const tkit = useTranslations("kit");
  const tcat = useTranslations("categories.items");
  const tpatch = useTranslations("patch");
  const router = useRouter();

  const [size, setSize] = useState<string | null>(null);
  const [patch, setPatch] = useState<PatchId>("none");
  const [qty, setQty] = useState(1);
  const [pname, setPname] = useState("");
  const [pnumber, setPnumber] = useState("");
  const [view, setView] = useState<View>("front");
  const [imgIndex, setImgIndex] = useState(0);
  const [guideOpen, setGuideOpen] = useState(false);
  const [error, setError] = useState(false);

  const photos = galleryImages(jersey);
  const activePhoto = photos[Math.min(imgIndex, Math.max(0, photos.length - 1))];
  const personalized = pname.trim() !== "" || pnumber.trim() !== "";
  // Live preview: the drawn jersey shows the customer's chosen number as they type.
  const previewColorway = pnumber.trim() ? { ...jersey.colorway, number: pnumber.trim() } : jersey.colorway;
  const onSale = isOnSale(jersey);
  const outOfStock = jersey.stock <= 0;
  const base = effectivePrice(jersey);
  const unitPrice = base + (personalized ? PERSONALIZATION_EUR : 0);

  // Kit options are derived from the number of photos: each kit uses a pair of
  // images (front + back). 4 photos → Home/Away, 6 → +Third, 8 → +Fourth.
  // Picking a kit jumps the gallery to that kit's front image (index = i*2).
  const kitCount = Math.min(KIT_KEYS.length, Math.floor(photos.length / 2));
  const hasKits = kitCount >= 2;
  const kitKeys = KIT_KEYS.slice(0, kitCount);
  const activeKit = hasKits ? Math.min(kitKeys.length - 1, Math.floor(imgIndex / 2)) : 0;
  const kitChoice = hasKits ? kitKeys[activeKit] : undefined;
  // Real photo to carry on the cart line: strictly the FRONT photo of the chosen
  // kit — home → 1st photo, away → 3rd, third → 5th, fourth → 7th (gallery order
  // is front/back pairs). Falls back to the shown/primary photo when no kits.
  const KIT_FRONT: Record<string, number> = { home: 0, away: 2, third: 4, fourth: 6 };
  const cartImage =
    (kitChoice ? photos[KIT_FRONT[kitChoice]] : activePhoto) ?? photos[0] ?? jersey.imageUrl ?? null;

  function ensureSize() {
    if (!size) {
      setError(true);
      return false;
    }
    return true;
  }

  function onAdd() {
    if (!ensureSize()) return;
    addToCart({ jersey, size: size!, patch, quantity: qty, name: pname, number: pnumber, kitChoice, imageUrl: cartImage });
  }

  function onQuickBuy() {
    if (!ensureSize()) return;
    addToCart({ jersey, size: size!, patch, quantity: qty, name: pname, number: pnumber, kitChoice, imageUrl: cartImage });
    closeCart();
    router.push("/checkout");
  }

  return (
    <div className="grid gap-10 lg:grid-cols-2 lg:gap-14">
      {/* Gallery */}
      <div>
        <div className="relative flex aspect-square items-center justify-center overflow-hidden border border-line bg-cloud">
          {onSale && (
            <div className="absolute left-3 top-3 z-10">
              <Badge tone="solid">{tprod("sale")} −{salePercent(jersey)}%</Badge>
            </div>
          )}
          {activePhoto ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={activePhoto} alt={jersey.title} className="h-full w-full object-contain p-6" />
          ) : view === "detail" ? (
            <div
              className="h-full w-full"
              style={{
                background: `repeating-linear-gradient(45deg, ${jersey.colorway.primary} 0 28px, ${jersey.colorway.secondary} 28px 34px)`,
              }}
              aria-hidden="true"
            />
          ) : (
            <JerseyGraphic
              colorway={previewColorway}
              seed={`pdp-${jersey.id}-${view}`}
              className={cn("h-full w-full p-10 transition-transform", view === "back" && "scale-125")}
            />
          )}
        </div>

        {photos.length > 1 ? (
          /* Real photo gallery: a thumbnail per image. */
          <div className="mt-3 flex flex-wrap gap-3">
            {photos.map((src, i) => (
              <button
                key={src}
                type="button"
                onClick={() => setImgIndex(i)}
                aria-label={`${jersey.title} ${i + 1}`}
                aria-pressed={i === imgIndex}
                className={cn(
                  "flex h-20 w-20 items-center justify-center overflow-hidden border bg-cloud transition-colors",
                  i === imgIndex ? "border-ink" : "border-line hover:border-line-strong",
                )}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt="" className="h-full w-full object-contain p-1" />
              </button>
            ))}
          </div>
        ) : photos.length === 0 ? (
          /* No photos: generated front / back / fabric views. */
          <div className="mt-3 flex gap-3">
            {VIEWS.map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setView(v)}
                aria-label={t(`views.${v}`)}
                aria-pressed={view === v}
                className={cn(
                  "flex h-20 w-20 items-center justify-center overflow-hidden border bg-cloud transition-colors",
                  view === v ? "border-ink" : "border-line hover:border-line-strong",
                )}
              >
                {v === "detail" ? (
                  <span
                    className="h-full w-full"
                    style={{ background: `linear-gradient(135deg, ${jersey.colorway.primary} 50%, ${jersey.colorway.secondary} 50%)` }}
                  />
                ) : (
                  <JerseyGraphic colorway={jersey.colorway} seed={`thumb-${jersey.id}-${v}`} className={cn("h-full w-full p-2", v === "back" && "scale-125")} />
                )}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {/* Buy box */}
      <div>
        <nav aria-label="Breadcrumb" className="font-mono text-[11px] uppercase tracking-[0.12em] text-faint">
          <Link href="/" className="hover:text-ink">{t("home")}</Link>
          <span className="px-2">/</span>
          <Link href={`/${CAT_SLUG[jersey.category]}`} className="hover:text-ink">{tcat(jersey.category)}</Link>
        </nav>

        <h1 className="display mt-4 text-4xl text-ink sm:text-5xl">{jersey.team}</h1>
        <p className="mt-2 font-mono text-xs uppercase tracking-[0.14em] text-mute">
          {!hasKits && <>{tkit(jersey.kit)} · </>}
          {jersey.season ? <>{jersey.season} · </> : null}
          {tcat(jersey.category)}
        </p>
        <p className="mt-5 flex flex-wrap items-baseline gap-3 font-mono text-2xl">
          {onSale && <span className="text-xl text-faint line-through">{formatPrice(jersey.priceEur)}</span>}
          <span className="text-ink">{formatPrice(unitPrice)}</span>
          {onSale && (
            <span className="bg-ink px-2 py-1 text-[11px] uppercase tracking-[0.1em] text-on-ink">
              {tprod("sale")} −{salePercent(jersey)}%
            </span>
          )}
          {personalized && (
            <span className="align-middle text-[11px] uppercase tracking-[0.1em] text-mute">
              {t("inclPersonalization", { amount: formatPrice(PERSONALIZATION_EUR) })}
            </span>
          )}
        </p>
        <p className="mt-5 max-w-md text-sm leading-relaxed text-mute">{jersey.description}</p>

        {/* Kit (derived from the number of photos; jumps the gallery) */}
        {hasKits && (
          <div className="mt-8">
            <span className="mb-3 block font-mono text-xs uppercase tracking-[0.14em] text-ink">{t("kit")}</span>
            <div className="flex flex-wrap gap-2">
              {kitKeys.map((k, i) => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={activeKit === i}
                  onClick={() => setImgIndex(i * 2)}
                  className={cn(
                    "h-11 border px-4 font-mono text-xs uppercase tracking-[0.1em] transition-colors",
                    activeKit === i ? "border-ink bg-ink text-on-ink" : "border-line-strong text-ink hover:bg-cloud",
                  )}
                >
                  {tkit(k)}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Size */}
        <div className="mt-8">
          <div className="mb-3 flex items-center justify-between">
            <span className="font-mono text-xs uppercase tracking-[0.14em] text-ink">{t("size")}</span>
            <button type="button" onClick={() => setGuideOpen(true)} className="font-mono text-[11px] uppercase tracking-[0.12em] text-mute underline underline-offset-4 hover:text-ink">
              {t("sizeGuide")}
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {jersey.sizes.map((s) => {
              const out = !sizeInStock(jersey, s);
              return (
                <button
                  key={s}
                  type="button"
                  disabled={out}
                  aria-pressed={size === s}
                  title={out ? t("outOfStock") : undefined}
                  onClick={() => { setSize(s); setError(false); }}
                  className={cn(
                    "h-11 min-w-12 border px-3 font-mono text-sm transition-colors",
                    out
                      ? "cursor-not-allowed border-line text-faint line-through opacity-50"
                      : size === s
                        ? "border-ink bg-ink text-on-ink"
                        : "border-line-strong text-ink hover:bg-cloud",
                  )}
                >
                  {s}
                </button>
              );
            })}
          </div>
          {error && <p className="mt-2 font-mono text-[11px] uppercase tracking-[0.1em] text-[#b4231f]">{t("selectSize")}</p>}
        </div>

        {/* Patch */}
        <div className="mt-6">
          <span className="mb-3 block font-mono text-xs uppercase tracking-[0.14em] text-ink">{t("patch")}</span>
          <div className="flex flex-wrap gap-2">
            {PATCH_OPTIONS.map((p) => (
              <button
                key={p.id}
                type="button"
                aria-pressed={patch === p.id}
                onClick={() => setPatch(p.id)}
                className={cn(
                  "h-11 border px-4 font-mono text-xs uppercase tracking-[0.1em] transition-colors",
                  patch === p.id ? "border-ink bg-ink text-on-ink" : "border-line-strong text-ink hover:bg-cloud",
                )}
              >
                {tpatch(p.id)}
              </button>
            ))}
          </div>
        </div>

        {/* Personalization */}
        <div className="mt-6">
          <div className="mb-3 flex items-center justify-between">
            <span className="font-mono text-xs uppercase tracking-[0.14em] text-ink">{t("personalize")}</span>
            <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-mute">
              + {formatPrice(PERSONALIZATION_EUR)}
            </span>
          </div>
          <p className="mb-3 text-[12px] leading-relaxed text-faint">{t("personalizeNote")}</p>
          <div className="flex gap-3">
            <label className="flex flex-1 flex-col gap-1.5">
              <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-mute">{t("shirtName")}</span>
              <input
                type="text"
                value={pname}
                maxLength={SHIRT_NAME_MAX}
                onChange={(e) => setPname(sanitizeShirtName(e.target.value))}
                placeholder={t("shirtNamePlaceholder")}
                className="h-11 border border-line-strong bg-card px-3 font-mono text-sm uppercase tracking-[0.1em] text-ink focus:outline-none focus-visible:outline-2 focus-visible:outline-ink"
              />
            </label>
            <label className="flex w-24 flex-col gap-1.5">
              <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-mute">{t("shirtNumber")}</span>
              <input
                type="text"
                inputMode="numeric"
                value={pnumber}
                onChange={(e) => setPnumber(sanitizeShirtNumber(e.target.value))}
                placeholder="10"
                className="h-11 border border-line-strong bg-card px-3 text-center font-mono text-sm text-ink focus:outline-none focus-visible:outline-2 focus-visible:outline-ink"
              />
            </label>
          </div>
          {personalized && (
            <p className="mt-3 inline-flex items-center gap-2 border border-line bg-cloud px-3 py-2 font-mono text-[12px] uppercase tracking-[0.14em] text-ink">
              <span className="text-faint">{t("preview")}:</span>
              {pname.trim() && <span>{pname.trim()}</span>}
              {pnumber.trim() && <span className="text-lg">{pnumber.trim()}</span>}
            </p>
          )}
        </div>

        {/* Quantity */}
        <div className="mt-6">
          <span className="mb-3 block font-mono text-xs uppercase tracking-[0.14em] text-ink">{t("quantity")}</span>
          <div className="inline-flex items-center border border-line-strong">
            <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} disabled={qty <= 1} aria-label={t("decrease")} className="inline-flex h-11 w-11 items-center justify-center text-ink disabled:opacity-30 hover:bg-cloud">
              <MinusIcon width={16} height={16} />
            </button>
            <span className="w-12 text-center font-mono text-sm">{qty}</span>
            <button type="button" onClick={() => setQty((q) => Math.min(10, q + 1))} disabled={qty >= 10} aria-label={t("increase")} className="inline-flex h-11 w-11 items-center justify-center text-ink disabled:opacity-30 hover:bg-cloud">
              <PlusIcon width={16} height={16} />
            </button>
          </div>
        </div>

        {/* Actions */}
        {outOfStock ? (
          <div className="mt-8 flex h-16 items-center justify-center rounded-full bg-cloud px-8 text-base font-medium text-mute">
            {t("outOfStock")}
          </div>
        ) : (
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              onClick={onAdd}
              className="inline-flex h-16 flex-1 items-center justify-center gap-2.5 rounded-full bg-ink px-8 text-base font-semibold text-on-ink shadow-[0_16px_38px_-14px_rgba(0,0,0,0.55)] transition-colors hover:bg-ink-2"
            >
              <CartIcon width={20} height={20} /> {t("addToCart")}
            </button>
            <button
              type="button"
              onClick={onQuickBuy}
              className="inline-flex h-16 flex-1 items-center justify-center gap-2.5 rounded-full border border-line-strong px-8 text-base font-semibold text-ink transition-colors hover:bg-ink hover:text-on-ink"
            >
              {t("quickBuy")} <ArrowRightIcon width={18} height={18} />
            </button>
          </div>
        )}

        <p className="mt-4 font-mono text-[11px] uppercase tracking-[0.1em] text-faint">
          {jersey.stock > 0 ? t("inStock") : t("outOfStock")} · {t("demoData")}
        </p>

        <DeliveryTimeline />
      </div>

      <SizeGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />
    </div>
  );
}
