"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { ProductImage } from "@/components/ui/ProductImage";
import { StarIcon, ArrowRightIcon } from "@/components/ui/Icons";
import { addToCart } from "@/cart/store";
import { SIZES, galleryImages, sizeInStock, type Jersey } from "@/data/catalog";
import { cn } from "@/lib/cn";
import type { ReviewCardData } from "./ReviewsCarousel";

const MAX = 12; // total reviews shown across the carousel

/** First in-stock size for a quick add, else the first listed size. */
function defaultSize(j: Jersey): string {
  return SIZES.find((s) => j.sizes.includes(s) && sizeInStock(j, s)) ?? j.sizes[0] ?? "M";
}

function Stars({ rating, size = 16 }: { rating: number; size?: number }) {
  return (
    <span className="inline-flex items-center gap-1" aria-hidden>
      {[1, 2, 3, 4, 5].map((n) => (
        <StarIcon key={n} width={size} height={size} className={cn(n <= rating ? "text-ink" : "text-line")} />
      ))}
    </span>
  );
}

function Avatar({ r, className }: { r: ReviewCardData; className?: string }) {
  return (
    <span className={cn("block overflow-hidden rounded-full border border-line bg-cloud", className)}>
      <ProductImage
        imageUrl={r.imageUrl || r.product.imageUrl}
        colorway={r.product.colorway}
        title={r.product.title}
        seed={`review-${r.id}`}
        className="h-full w-full p-1.5"
      />
    </span>
  );
}

/**
 * Reviews shown as a centred avatar carousel (OFFCULTURE-style): one enlarged
 * avatar with its star rating, quote and author, a strip of selectable avatars
 * below, and prev/next arrows. Content is admin-managed; the reviewed product's
 * own Add-to-bag is kept so a customer can shop the look. Nothing is fabricated.
 */
export function ReviewsAvatarCarousel({ reviews }: { reviews: ReviewCardData[] }) {
  const t = useTranslations("reviews");
  const items = reviews.slice(0, MAX);
  const [active, setActive] = useState(0);
  const [added, setAdded] = useState(false);
  const cur = items[active];
  if (!cur) return null;

  const select = (i: number) => {
    setActive((i + items.length) % items.length);
    setAdded(false);
  };
  const outOfStock = cur.product.stock <= 0;

  function onAdd(j: Jersey) {
    addToCart({
      jersey: j,
      size: defaultSize(j),
      patch: "none",
      quantity: 1,
      imageUrl: galleryImages(j)[0] ?? j.imageUrl ?? null,
    });
    setAdded(true);
    setTimeout(() => setAdded(false), 1600);
  }

  return (
    <div className="relative mx-auto max-w-2xl px-10 text-center sm:px-14">
      {items.length > 1 && (
        <>
          <button
            type="button"
            onClick={() => select(active - 1)}
            aria-label={t("prev")}
            className="absolute left-0 top-14 inline-flex h-10 w-10 items-center justify-center rounded-full border border-line-strong text-ink transition-colors hover:bg-ink hover:text-on-ink sm:top-16"
          >
            <ArrowRightIcon width={16} height={16} className="rotate-180" />
          </button>
          <button
            type="button"
            onClick={() => select(active + 1)}
            aria-label={t("next")}
            className="absolute right-0 top-14 inline-flex h-10 w-10 items-center justify-center rounded-full border border-line-strong text-ink transition-colors hover:bg-ink hover:text-on-ink sm:top-16"
          >
            <ArrowRightIcon width={16} height={16} />
          </button>
        </>
      )}

      <Avatar r={cur} className="mx-auto h-28 w-28 sm:h-32 sm:w-32" />

      <div className="mt-5 flex justify-center">
        <Stars rating={cur.rating} size={17} />
      </div>
      {cur.title && <p className="mt-3 text-sm font-semibold text-ink">{cur.title}</p>}
      <p className="mx-auto mt-2 max-w-md text-[15px] leading-relaxed text-mute">“{cur.text}”</p>
      <p className="mt-3 font-mono text-[11px] uppercase tracking-[0.16em] text-faint">— {cur.author}</p>

      {/* Shop the reviewed product (kept feature). */}
      <div className="mt-6 flex items-center justify-center gap-2.5">
        <Link
          href={`/product/${cur.product.slug}`}
          className="inline-flex h-9 items-center justify-center rounded-full border border-line-strong px-5 font-mono text-[10px] uppercase tracking-[0.14em] text-ink transition-colors hover:bg-cloud"
        >
          {t("viewProduct")}
        </Link>
        <button
          type="button"
          onClick={() => onAdd(cur.product)}
          disabled={outOfStock}
          className={cn(
            "inline-flex h-9 items-center justify-center rounded-full px-5 font-mono text-[10px] uppercase tracking-[0.14em] transition-colors",
            outOfStock
              ? "cursor-not-allowed border border-line text-faint"
              : "bg-ink text-on-ink hover:bg-ink-2",
          )}
        >
          {outOfStock ? t("outOfStock") : added ? t("added") : t("addToBag")}
        </button>
      </div>

      {/* Selectable avatar strip. */}
      {items.length > 1 && (
        <div className="no-scrollbar mt-9 flex items-center justify-center gap-3 overflow-x-auto">
          {items.map((r, i) => (
            <button
              type="button"
              key={r.id}
              onClick={() => select(i)}
              aria-label={r.author}
              className={cn(
                "shrink-0 rounded-full transition-opacity",
                i === active ? "opacity-100 ring-2 ring-ink ring-offset-2 ring-offset-paper" : "opacity-45 hover:opacity-80",
              )}
            >
              <Avatar r={r} className="h-11 w-11" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
