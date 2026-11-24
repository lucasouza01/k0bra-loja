"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { ProductImage } from "@/components/ui/ProductImage";
import { addToCart } from "@/cart/store";
import { SIZES, effectivePrice, formatPrice, galleryImages, sizeInStock, type Jersey } from "@/data/catalog";

/** First in-stock size for a one-tap add, else the first listed size. */
function defaultSize(j: Jersey): string {
  return SIZES.find((s) => j.sizes.includes(s) && sizeInStock(j, s)) ?? j.sizes[0] ?? "M";
}

/**
 * Post-purchase upsell shown on the thank-you page: a short rail of
 * complementary products with a one-tap "Add to bag" (opens the cart drawer).
 * Honest — no fake urgency or fabricated discounts; just real catalogue items.
 */
export function UpsellRail({ products }: { products: Jersey[] }) {
  const t = useTranslations("upsell");
  const [addedId, setAddedId] = useState<string | null>(null);
  if (products.length === 0) return null;

  function add(j: Jersey) {
    addToCart({ jersey: j, size: defaultSize(j), patch: "none", quantity: 1, imageUrl: galleryImages(j)[0] ?? j.imageUrl ?? null });
    setAddedId(j.id);
    setTimeout(() => setAddedId((cur) => (cur === j.id ? null : cur)), 1600);
  }

  return (
    <section aria-labelledby="upsell-heading" className="mt-14">
      <div className="text-center">
        <h2 id="upsell-heading" className="display text-2xl text-ink sm:text-3xl">
          {t("title")}
        </h2>
        <p className="mt-2 font-mono text-[11px] uppercase tracking-[0.12em] text-faint">{t("subtitle")}</p>
      </div>

      <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
        {products.map((j) => {
          const out = j.stock <= 0;
          return (
            <div key={j.id} className="group bg-cloud">
              <Link href={`/product/${j.slug}`} aria-label={j.title} className="relative block aspect-[3/4] overflow-hidden">
                <ProductImage
                  imageUrl={j.imageUrl}
                  colorway={j.colorway}
                  title={j.title}
                  seed={j.id}
                  className="h-full w-full p-4 transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                  imgClassName="transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                />
              </Link>
              <div className="px-1 pb-2 pt-2.5">
                <p className="truncate text-sm font-semibold text-ink">{j.team}</p>
                <p className="mt-0.5 font-mono text-[12px] text-mute">{formatPrice(effectivePrice(j))}</p>
                <button
                  type="button"
                  onClick={() => add(j)}
                  disabled={out}
                  className={`mt-2 inline-flex h-9 w-full items-center justify-center font-mono text-[10px] uppercase tracking-[0.14em] transition-colors ${
                    out
                      ? "cursor-not-allowed border border-line text-faint"
                      : addedId === j.id
                        ? "bg-ink text-on-ink"
                        : "border border-line-strong text-ink hover:bg-ink hover:text-on-ink"
                  }`}
                >
                  {out ? t("soldOut") : addedId === j.id ? t("added") : t("add")}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
