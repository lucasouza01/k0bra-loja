"use client";

import { ApproxPrice } from "@/components/currency/CurrencyProvider";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { JerseyGraphic } from "@/components/ui/JerseyGraphic";
import { Badge } from "@/components/ui/Badge";
import { SizeGuideModal } from "./SizeGuideModal";
import { DeliveryTimeline } from "./DeliveryTimeline";
import { CartIcon, MinusIcon, PlusIcon, ReturnIcon, ShieldIcon, TruckIcon } from "@/components/ui/Icons";
import { CardBrands } from "@/components/ui/CardBrands";
import { addToCart } from "@/cart/store";
import {
  CAT_SLUG,
  effectivePrice,
  formatPrice,
  FREE_SHIPPING_OVER,
  galleryImages,
  isOnSale,
  PERSONALIZATION_EUR,
  salePercent,
  SHIRT_NAME_MAX,
  sanitizeShirtName,
  sanitizeShirtNumber,
  sizeInStock,
  type Jersey,
  type PatchId,
} from "@/data/catalog";
import { patchesFor } from "@/data/patches";
import { cn } from "@/lib/cn";
import { imgProps } from "@/lib/img";
import { deriveCollection, isCountry } from "@/lib/taxonomy";

type View = "front" | "back" | "detail";
const VIEWS: View[] = ["front", "back", "detail"];
const KIT_KEYS = ["home", "away", "third", "fourth"] as const;

export function ProductDetail({ jersey }: { jersey: Jersey }) {
  const t = useTranslations("pdp");
  const tprod = useTranslations("product");
  const tkit = useTranslations("kit");
  const tcat = useTranslations("categories.items");
  const tpatch = useTranslations("patch");

  const patchOptions = patchesFor(jersey);
  const [size, setSize] = useState<string | null>(null);
  const [patch, setPatch] = useState<PatchId>("none");
  const qty = 1;
  const [pname, setPname] = useState("");
  const [pnumber, setPnumber] = useState("");
  const [view, setView] = useState<View>("front");
  const [imgIndex, setImgIndex] = useState(0);
  const [guideOpen, setGuideOpen] = useState(false);
  const [error, setError] = useState(false);
  // Mobile: a slim "Add to bag" bar whenever the main button is off screen.
  const buyRef = useRef<HTMLDivElement>(null);
  const sizeRef = useRef<HTMLDivElement>(null);
  const [showBar, setShowBar] = useState(false);
  // Name & number sit behind "Personalise · +€3" to keep the buy box calm.
  const [personalOpen, setPersonalOpen] = useState(false);
  useEffect(() => {
    const el = buyRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    // Hidden while the buy buttons OR the footer are on screen (so the bar
    // never covers the footer's last lines).
    const seen = new Map<Element, boolean>();
    const foot = document.querySelector("footer");
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) seen.set(e.target, e.isIntersecting);
      setShowBar(![...seen.values()].some(Boolean));
    });
    io.observe(el);
    if (foot) io.observe(foot);
    return () => io.disconnect();
  }, []);
  // National-team shirts imported as "club" still show the right category.
  const category = jersey.category === "club" && isCountry(jersey.collection?.trim() || deriveCollection(jersey.title)) ? "national" : jersey.category;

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
      sizeRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      return false;
    }
    return true;
  }

  function onAdd() {
    if (!ensureSize()) return;
    addToCart({ jersey, size: size!, patch, quantity: qty, name: pname, number: pnumber, kitChoice, imageUrl: cartImage });
  }

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2 lg:gap-14">
      {/* Gallery — stays in view on desktop while the buy box scrolls */}
      <div className="lg:sticky lg:top-24 lg:self-start">
        <nav aria-label="Breadcrumb" className="mb-3 font-mono text-[11px] uppercase tracking-[0.12em] text-faint">
          <Link href="/" className="hover:text-ink">{t("home")}</Link>
          <span className="px-2">/</span>
          <Link href={`/${CAT_SLUG[category]}`} className="hover:text-ink">{tcat(category)}</Link>
        </nav>
        <div className="relative -mx-4 flex aspect-square items-center justify-center overflow-hidden border-y border-line bg-cloud sm:mx-0 sm:border">
          {onSale && (
            <div className="sale-ui absolute left-3 top-3 z-10">
              <Badge tone="solid">{tprod("sale")} −{salePercent(jersey)}%</Badge>
            </div>
          )}
          {activePhoto ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              {...imgProps(activePhoto, "(min-width: 1024px) 45vw, 100vw", [480, 720, 1080, 1600])}
              alt={jersey.title}
              fetchPriority="high"
              decoding="async"
              className="h-full w-full object-cover sm:object-contain sm:p-6"
            />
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
          <div className="no-scrollbar mt-3 flex gap-3 overflow-x-auto">
            {photos.map((src, i) => (
              <button
                key={src}
                type="button"
                onClick={() => setImgIndex(i)}
                aria-label={`${jersey.title} ${i + 1}`}
                aria-pressed={i === imgIndex}
                className={cn(
                  "flex h-16 w-16 shrink-0 items-center sm:h-20 sm:w-20 justify-center overflow-hidden border bg-cloud transition-colors",
                  i === imgIndex ? "border-ink" : "border-line hover:border-line-strong",
                )}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img {...imgProps(src, "80px", [240])} alt="" loading="lazy" decoding="async" className="h-full w-full object-contain p-1" />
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
                  "flex h-16 w-16 shrink-0 items-center sm:h-20 sm:w-20 justify-center overflow-hidden border bg-cloud transition-colors",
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
        <h1 className="display text-4xl text-ink sm:text-5xl">{jersey.team}</h1>
        <p className="mt-2 text-[13px] text-mute">
          {jersey.season && !jersey.team.includes(jersey.season) ? <>{jersey.season} · </> : null}
          {tcat(category)}
        </p>
        <p className="mt-4 flex flex-wrap items-baseline gap-3 font-mono text-2xl">
          {onSale && <span className="sale-ui text-xl text-faint line-through">{formatPrice(jersey.priceEur)}</span>}
          <span className={cn(onSale && "font-bold", "text-ink")}>{formatPrice(unitPrice)}</span>
          <ApproxPrice eur={unitPrice} className="text-sm" />
          {onSale && (
            <span className="sale-ui rounded bg-ink px-2 py-1 text-[11px] font-bold uppercase tracking-[0.1em] text-on-ink">
              −{salePercent(jersey)}%
            </span>
          )}
          {personalized && (
            <span className="align-middle text-[11px] uppercase tracking-[0.1em] text-mute">
              {t("inclPersonalization", { amount: formatPrice(PERSONALIZATION_EUR) })}
            </span>
          )}
        </p>
        {/* The description is not shown on the page (owner, Dec 2026); it still
            feeds the meta description and the Product JSON-LD. */}

        {/* Kit (derived from the number of photos; jumps the gallery) */}
        {hasKits && (
          <div className="mt-7">
            <span className="mb-2.5 block text-[11px] font-medium uppercase tracking-[0.12em] text-mute">{t("kit")}</span>
            <div className="flex flex-wrap gap-2">
              {kitKeys.map((k, i) => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={activeKit === i}
                  onClick={() => setImgIndex(i * 2)}
                  className={cn(
                    "h-10 border px-4 text-[13px] transition-colors",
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
        <div className="mt-7 scroll-mt-24" ref={sizeRef}>
          <div className="mb-2.5 flex items-center justify-between">
            <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-mute">{t("size")}</span>
            <button type="button" onClick={() => setGuideOpen(true)} className="text-[12px] text-mute underline underline-offset-4 hover:text-ink">
              {t("sizeGuide")}
            </button>
          </div>
          <div className="grid grid-cols-5 gap-2 sm:flex sm:flex-wrap">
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
                    "h-11 min-w-0 border px-2 font-mono text-sm transition-colors sm:min-w-12 sm:px-3",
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
          <p className="mt-2.5 text-[12px] text-faint">
            {t("sizeHelp")}{" "}
            <a href="https://wa.me/351923539458" target="_blank" rel="noopener noreferrer" className="text-mute underline underline-offset-2 hover:text-ink">
              WhatsApp
            </a>
          </p>
        </div>

        {/* Patch — real, year-gated options for this shirt (league / trophy). */}
        {patchOptions.length > 1 && (
          <div className="mt-6">
            <span className="mb-2.5 block text-[11px] font-medium uppercase tracking-[0.12em] text-mute">{t("patch")}</span>
            <div className="flex flex-wrap gap-2">
              {patchOptions.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={patch === p.id}
                  onClick={() => setPatch(p.id)}
                  className={cn(
                    "h-10 border px-4 text-[13px] transition-colors",
                    patch === p.id ? "border-ink bg-ink text-on-ink" : "border-line-strong text-ink hover:bg-cloud",
                  )}
                >
                  {p.label ?? tpatch(p.id)}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Personalization */}
        <div className="mt-6 border-t border-line pt-4">
          <button
            type="button"
            onClick={() => setPersonalOpen((o) => !o)}
            aria-expanded={personalOpen}
            className="flex w-full items-center justify-between text-left"
          >
            <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-mute">
              {t("personalize")} <span className="normal-case tracking-normal text-faint">· +{formatPrice(PERSONALIZATION_EUR)}</span>
            </span>
            {personalOpen ? <MinusIcon width={15} height={15} className="text-mute" /> : <PlusIcon width={15} height={15} className="text-mute" />}
          </button>
          {personalOpen && (
          <div className="mt-3 flex gap-3">
            <label className="flex flex-1 flex-col gap-1.5">
              <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-mute">
                {t("shirtName")}
              </span>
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
          )}
          {personalized && (
            <p className="mt-3 inline-flex items-center gap-2 border border-line bg-cloud px-3 py-2 font-mono text-[12px] uppercase tracking-[0.14em] text-ink">
              <span className="text-faint">{t("preview")}:</span>
              {pname.trim() && <span>{pname.trim()}</span>}
              {pnumber.trim() && <span className="text-lg">{pnumber.trim()}</span>}
            </p>
          )}
        </div>

        {/* Actions */}
        <div ref={buyRef}>
        {outOfStock ? (
          <div className="mt-6 flex h-14 w-full items-center justify-center rounded-full bg-cloud px-8 text-[15px] font-medium text-mute">
            {t("outOfStock")}
          </div>
        ) : (
          <button
            type="button"
            onClick={onAdd}
            className="mt-6 inline-flex h-14 w-full items-center justify-center gap-2.5 rounded-full bg-ink px-8 text-[15px] font-semibold text-on-ink transition-colors hover:bg-ink-2"
          >
            <CartIcon width={20} height={20} /> {t("addToCart")}
          </button>
        )}
        </div>

        {/* Accepted card brands */}
        <CardBrands className="mt-4 justify-center" />

        {/* Stock + the shop's real policies, right under the button (no claims beyond them). */}
        <ul className="mt-5 grid gap-2.5 border-t border-line pt-5 text-[13px] text-mute">
          <li className="flex items-center gap-2.5">
            <span
              aria-hidden
              className={cn("ml-1 mr-0.5 h-2 w-2 rounded-full", jersey.stock > 0 ? "bg-[#3fa66b]" : "bg-faint")}
            />
            <span className={jersey.stock > 0 ? "text-ink" : undefined}>
              {jersey.stock > 0 ? t("inStock") : t("outOfStock")}
            </span>
          </li>
          <li>
            <Link href="/shipping" className="flex items-center gap-2.5 transition-colors hover:text-ink">
              <TruckIcon width={16} height={16} className="shrink-0" aria-hidden /> {t("perkShipping", { amount: formatPrice(FREE_SHIPPING_OVER) })}
            </Link>
          </li>
          <li>
            <Link href="/returns" className="flex items-center gap-2.5 transition-colors hover:text-ink">
              <ReturnIcon width={16} height={16} className="shrink-0" aria-hidden /> {t("perkReturns")}
            </Link>
          </li>
          <li className="flex items-center gap-2.5">
            <ShieldIcon width={16} height={16} className="shrink-0" aria-hidden /> {t("perkSecure")}
          </li>
        </ul>

        <DeliveryTimeline />
      </div>

      <SizeGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />

      {/* Mobile: slim buy bar while the main button is off screen */}
      {!outOfStock && (
        <div
          className={cn(
            "fixed inset-x-0 bottom-0 z-40 flex items-center gap-3 border-t border-line bg-paper/95 px-4 pt-3 backdrop-blur transition-transform duration-200 motion-reduce:transition-none lg:hidden",
            showBar ? "translate-y-0" : "pointer-events-none translate-y-full",
          )}
          style={{ paddingBottom: "calc(0.75rem + env(safe-area-inset-bottom, 0px))" }}
          aria-hidden={!showBar}
        >
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-semibold text-ink">{jersey.team}</p>
            <p className="font-mono text-[13px] text-ink">
              {formatPrice(unitPrice)}
              {size && <span className="text-mute"> · {size}</span>}
            </p>
          </div>
          <button
            type="button"
            tabIndex={showBar ? 0 : -1}
            onClick={onAdd}
            className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-ink px-6 text-[15px] font-semibold text-on-ink"
          >
            <CartIcon width={18} height={18} /> {size ? t("addToCart") : t("chooseSize")}
          </button>
        </div>
      )}
    </div>
  );
}
