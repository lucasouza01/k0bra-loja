"use client";

import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { ProductImage } from "@/components/ui/ProductImage";
import { PromoForm } from "@/components/cart/PromoForm";
import { FreeShipBar } from "@/components/cart/FreeShipBar";
import { BagSuggestions } from "@/components/cart/BagSuggestions";
import { CloseIcon, MinusIcon, PlusIcon, TrashIcon } from "@/components/ui/Icons";
import { useCart } from "@/cart/useCart";
import { cartDeal, cartItemCount, cartSubtotal, closeCart, lineUnitPrice, removeLine, setLineQty } from "@/cart/store";
import { bundleMissing, formatPrice, promoFreeShipping } from "@/data/catalog";
import { ApproxPrice } from "@/components/currency/CurrencyProvider";
import { cn } from "@/lib/cn";

/** Slide-in mini-cart (bag) drawer. Global; opens when items are added. */
export function CartDrawer({ bundle = false }: { bundle?: boolean }) {
  const t = useTranslations("cart");
  const tkit = useTranslations("kit");
  const tpatch = useTranslations("patch");
  const tpromo = useTranslations("promo");
  const state = useCart();
  const { lines, open, promo } = state;
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") closeCart();
    }
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!open) return null;
  const subtotal = cartSubtotal(state);
  const count = cartItemCount(state);
  const deal = cartDeal(state, bundle);
  const discount = deal.discountEur;
  const total = subtotal - discount;
  const missing = bundle && deal.source !== "code" ? bundleMissing(count) : 0;

  return (
    <div className="fixed inset-0 z-[80]" role="dialog" aria-modal="true" aria-label={t("title")}>
      <button
        type="button"
        aria-label={t("close")}
        onClick={closeCart}
        className="fade-in absolute inset-0 bg-black/50"
        tabIndex={-1}
      />
      <div className="drawer-in absolute right-0 top-0 flex h-full w-full max-w-md flex-col bg-paper shadow-2xl">
        <div className="flex items-center justify-between border-b border-line px-4 py-2.5 sm:px-5 sm:py-4">
          <h2 className="font-mono text-sm uppercase tracking-[0.16em] text-ink">
            {t("title")} ({lines.reduce((n, l) => n + l.quantity, 0)})
          </h2>
          <button
            ref={closeRef}
            type="button"
            onClick={closeCart}
            aria-label={t("close")}
            className="inline-flex h-10 w-10 items-center justify-center text-ink hover:bg-cloud"
          >
            <CloseIcon />
          </button>
        </div>

        {lines.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
            <p className="text-mute">{t("empty")}</p>
            <Link
              href="/retro"
              onClick={closeCart}
              className="inline-flex h-12 items-center justify-center rounded-full bg-ink px-7 text-sm font-semibold text-on-ink transition-colors hover:bg-ink-2"
            >
              {t("emptyCta")}
            </Link>
            <button
              type="button"
              onClick={closeCart}
              className="font-mono text-[11px] uppercase tracking-[0.14em] text-mute underline underline-offset-4 hover:text-ink"
            >
              {t("continue")}
            </button>
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto">
            <ul className="divide-y divide-line px-4 sm:px-5">
              {lines.map((line) => (
                <li key={line.lineId} className="flex gap-3 py-4 sm:gap-4 sm:py-5">
                  <div className="h-20 w-16 shrink-0 overflow-hidden rounded-2xl bg-cloud sm:h-24 sm:w-20">
                    <ProductImage
                      imageUrl={line.imageUrl}
                      colorway={line.number ? { ...line.colorway, number: line.number } : line.colorway}
                      title={line.team}
                      seed={line.lineId}
                      sizes="80px"
                      className="h-full w-full p-1.5 sm:p-2"
                    />
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="line-clamp-2 text-sm font-semibold text-ink">{line.team}</p>
                        {/* One short line: size first (what people check), then kit · season; the patch only when there is one. */}
                        <p className="mt-0.5 font-mono text-[11px] uppercase tracking-[0.08em] text-faint">
                          {[`${t("size")} ${line.size}`, tkit(line.kitChoice ?? line.kit), line.season, line.patch !== "none" ? tpatch(line.patch) : null]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                        {(line.name || line.number) && (
                          <p className="mt-0.5 font-mono text-[11px] uppercase tracking-[0.08em] text-ink">
                            {t("personalization")}: {[line.name, line.number].filter(Boolean).join(" ")}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => removeLine(line.lineId)}
                        aria-label={`${t("remove")}: ${line.team}`}
                        title={t("remove")}
                        className="-mr-2 -mt-2 inline-flex h-9 w-9 shrink-0 items-center justify-center text-mute transition-colors hover:text-ink"
                      >
                        <TrashIcon width={16} height={16} />
                      </button>
                    </div>
                    <div className="mt-auto flex items-center justify-between pt-2 sm:pt-3">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setLineQty(line.lineId, line.quantity - 1)}
                          disabled={line.quantity <= 1}
                          aria-label={t("decrease")}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-line text-ink transition-colors hover:bg-cloud disabled:opacity-30"
                        >
                          <MinusIcon width={14} height={14} />
                        </button>
                        <span className="w-7 text-center font-mono text-sm">{String(line.quantity).padStart(2, "0")}</span>
                        <button
                          type="button"
                          onClick={() => setLineQty(line.lineId, line.quantity + 1)}
                          aria-label={t("increase")}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-line text-ink transition-colors hover:bg-cloud"
                        >
                          <PlusIcon width={14} height={14} />
                        </button>
                      </div>
                      <span className="font-mono text-sm text-ink">
                        {formatPrice(lineUnitPrice(line) * line.quantity)}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            <BagSuggestions
              productId={lines[lines.length - 1].productId}
              size={lines[lines.length - 1].size}
              inBag={lines.map((l) => l.productId)}
            />
            </div>

            <div className="border-t border-line px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 sm:px-5 sm:py-5">
              <FreeShipBar subtotal={subtotal} free={deal.source !== "bundle" && promoFreeShipping(promo, subtotal, count)} className="mb-3 sm:mb-4" />
              {missing > 0 && <p className="-mt-1 mb-3 text-xs text-mute sm:mb-4">{tpromo("bundleMore", { count: missing })}</p>}
              <PromoForm compact collapsible />
              {/* Subtotal only matters when a discount sits between it and the total. */}
              {discount > 0 && (deal.source === "bundle" || promo) && (
                <div className="mt-4 flex items-center justify-between">
                  <span className="font-mono text-xs uppercase tracking-[0.14em] text-mute">{t("subtotal")}</span>
                  <span className="font-mono text-sm text-ink">{formatPrice(subtotal)}</span>
                </div>
              )}
              {discount > 0 && (deal.source === "bundle" || promo) && (
                <div className="mt-2 flex items-center justify-between">
                  <span className="font-mono text-xs uppercase tracking-[0.14em] text-ink">
                    {deal.source === "bundle" ? tpromo("bundle") : `${tpromo("discount")} (${promo?.code})`}
                  </span>
                  <span className="font-mono text-sm text-ink">−{formatPrice(discount)}</span>
                </div>
              )}
              <div className="mt-3 flex items-center justify-between border-t border-line pt-3">
                <span className="font-mono text-xs uppercase tracking-[0.14em] text-ink">{t("total")}</span>
                <span className="flex flex-col items-end">
                  <span className="font-mono text-lg text-ink">{formatPrice(total)}</span>
                  <ApproxPrice eur={total} />
                </span>
              </div>
              <p className="mt-1 text-[11px] text-faint sm:mt-2 sm:text-xs">{t("note")}</p>
              <Link
                href="/checkout"
                onClick={closeCart}
                className={cn(
                  "mt-3 flex h-12 w-full items-center justify-center rounded-full text-sm font-semibold transition-colors sm:mt-4 sm:h-14",
                  "bg-ink text-on-ink hover:bg-ink-2",
                )}
              >
                {t("checkout")}
              </Link>
              <button
                type="button"
                onClick={closeCart}
                className="mt-3 hidden w-full text-center font-mono text-[11px] uppercase tracking-[0.14em] text-mute underline underline-offset-4 hover:text-ink [@media(min-height:740px)]:block"
              >
                {t("continue")}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
