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
              {/* Managed photo (falls back to the product image / generated graphic).
                  Not a link — the product is reached via the explicit actions below. */}
              <div className="flex items-center gap-3 border-b border-line p-3">
                <div className="h-16 w-16 shrink-0 overflow-hidden border border-line bg-cloud">
                  <ProductImage
                    imageUrl={r.imageUrl || r.product.imageUrl}
                    colorway={r.product.colorway}
                    title={r.product.title}
                    seed={`review-${r.id}`}
                    className="h-full w-full p-1.5"
                  />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Stars rating={r.rating} />
                    <span className="font-mono text-[11px] text-ink">{r.rating.toFixed(1)}</span>
                  </div>
                  <p className="mt-1 truncate font-mono text-[11px] uppercase tracking-[0.1em] text-faint">
                    {r.author}
                  </p>
                </div>
              </div>

              <div className="flex flex-1 flex-col gap-2 p-4">
                {r.title && <p className="text-sm font-semibold text-ink">{r.title}</p>}
                <p className="line-clamp-3 flex-1 text-[13px] leading-relaxed text-mute">“{r.text}”</p>

                <div className="mt-1 flex items-center gap-2">
                  <Link
                    href={`/product/${r.product.slug}`}
                    className="inline-flex h-9 flex-1 items-center justify-center border border-line-strong px-3 font-mono text-[10px] uppercase tracking-[0.12em] text-ink transition-colors hover:bg-cloud"
                  >
                    {t("viewProduct")}
                  </Link>
                  <button
                    type="button"
                    onClick={() => onAdd(r.product, r.id)}
                    disabled={outOfStock}
                    className={cn(
                      "inline-flex h-9 flex-1 items-center justify-center px-3 font-mono text-[10px] uppercase tracking-[0.12em] transition-colors",
                      outOfStock
                        ? "cursor-not-allowed border border-line text-faint"
                        : "bg-ink text-on-ink hover:bg-ink-2",
                    )}
                  >
                    {outOfStock ? t("outOfStock") : added === r.id ? t("added") : t("addToBag")}
                  </button>
                </div>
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
