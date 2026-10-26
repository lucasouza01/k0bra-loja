"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { ProductImage } from "@/components/ui/ProductImage";
import { StarIcon, ArrowRightIcon } from "@/components/ui/Icons";
import { addToCart } from "@/cart/store";
import {
  SIZES,
  galleryImages,
  sizeInStock,
  type Jersey,
} from "@/data/catalog";
import { cn } from "@/lib/cn";

/** A review joined to its catalogue product (plain data — safe for the client). */
export type ReviewCardData = {
  id: string;
  author: string;
  rating: number;
  title?: string | null;
  text: string;
  imageUrl?: string | null;
  product: Jersey;
};

const PAGE = 3; // reviews visible at once
const MAX = 12; // total shown across the carousel

/** First in-stock size for a quick add, else the first listed size. */
function defaultSize(j: Jersey): string {
  return SIZES.find((s) => j.sizes.includes(s) && sizeInStock(j, s)) ?? j.sizes[0] ?? "M";
}

function Stars({ rating }: { rating: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-hidden>
      {[1, 2, 3, 4, 5].map((n) => (
        <StarIcon key={n} width={14} height={14} className={cn(n <= rating ? "text-ink" : "text-line")} />
      ))}
    </span>
  );
}

export function ReviewsCarousel({ reviews }: { reviews: ReviewCardData[] }) {
  const t = useTranslations("reviews");
  const items = reviews.slice(0, MAX);
  const pages = Math.max(1, Math.ceil(items.length / PAGE));
  const [page, setPage] = useState(0);
  const [added, setAdded] = useState<string | null>(null);

  const go = (dir: 1 | -1) => setPage((p) => (p + dir + pages) % pages);
  const visible = items.slice(page * PAGE, page * PAGE + PAGE);

  function onAdd(j: Jersey, id: string) {
    addToCart({
      jersey: j,
      size: defaultSize(j),
      patch: "none",
      quantity: 1,
      imageUrl: galleryImages(j)[0] ?? j.imageUrl ?? null,
    });
    setAdded(id);
    setTimeout(() => setAdded((cur) => (cur === id ? null : cur)), 1600);
  }

  return (
    <div>
      <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {visible.map((r) => {
          const outOfStock = r.product.stock <= 0;
          return (
            <li key={r.id} className="flex flex-col border border-line bg-card">
              {/* Managed photo (falls back to the product image / generated graphic) */}
              <Link
                href={`/product/${r.product.slug}`}
                className="block aspect-square overflow-hidden border-b border-line bg-cloud"
              >
                <ProductImage
                  imageUrl={r.imageUrl || r.product.imageUrl}
                  colorway={r.product.colorway}
                  title={r.product.title}
                  seed={`review-${r.id}`}
                  className="h-full w-full p-5"
                />
              </Link>

              <div className="flex flex-1 flex-col gap-3 p-5">
                <div className="flex items-center justify-between gap-2">
                  <Stars rating={r.rating} />
                  <span className="font-mono text-xs text-ink">
                    {r.rating.toFixed(1)}
                    <span className="text-faint">/5</span>
                  </span>
                </div>

                {r.title && <p className="text-sm font-semibold text-ink">{r.title}</p>}
                <p className="flex-1 text-sm leading-relaxed text-mute">“{r.text}”</p>

                <div className="flex items-center justify-between gap-2 border-t border-line pt-3">
                  <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-faint">{r.author}</span>
                  <Link
                    href={`/product/${r.product.slug}`}
                    className="truncate font-mono text-[11px] uppercase tracking-[0.1em] text-ink underline underline-offset-4 hover:text-mute"
                  >
                    {r.product.team}
                  </Link>
                </div>

                {/* Add the reviewed product to the bag */}
                <button
                  type="button"
                  onClick={() => onAdd(r.product, r.id)}
                  disabled={outOfStock}
                  className={cn(
                    "mt-1 h-10 w-full font-mono text-[11px] uppercase tracking-[0.14em] transition-colors",
                    outOfStock
                      ? "cursor-not-allowed border border-line text-faint"
                      : "bg-ink text-on-ink hover:bg-ink-2",
                  )}
                >
                  {outOfStock ? t("outOfStock") : added === r.id ? t("added") : t("addToBag")}
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      {/* Carousel controls — arrows move through pages of three (up to 12). */}
      {pages > 1 && (
        <div className="mt-6 flex items-center justify-center gap-4">
          <button
            type="button"
            onClick={() => go(-1)}
            aria-label={t("prev")}
            className="inline-flex h-10 w-10 items-center justify-center border border-line-strong text-ink transition-colors hover:bg-ink hover:text-on-ink"
          >
            <ArrowRightIcon width={16} height={16} className="rotate-180" />
          </button>
          <div className="flex items-center gap-2" aria-hidden>
            {Array.from({ length: pages }).map((_, i) => (
              <button
                type="button"
                key={i}
                onClick={() => setPage(i)}
                aria-label={`${i + 1}`}
                className={cn("h-1.5 w-1.5 rounded-full transition-colors", i === page ? "bg-ink" : "bg-line-strong/30")}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={() => go(1)}
            aria-label={t("next")}
            className="inline-flex h-10 w-10 items-center justify-center border border-line-strong text-ink transition-colors hover:bg-ink hover:text-on-ink"
          >
            <ArrowRightIcon width={16} height={16} />
          </button>
        </div>
      )}
    </div>
  );
}
