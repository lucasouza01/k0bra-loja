"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { ProductImage } from "@/components/ui/ProductImage";
import { StarIcon, ArrowRightIcon, CheckIcon } from "@/components/ui/Icons";
import { addToCart } from "@/cart/store";
import { SIZES, galleryImages, sizeInStock, type Jersey } from "@/data/catalog";
import { imgProps } from "@/lib/img";
import { cn } from "@/lib/cn";

/** A published review as plain data for the client. */
export type ReviewCard = {
  id: string;
  author: string;
  rating: number;
  title: string | null;
  text: string;
  photo: string | null; // the review's own photo
  productName: string;
  product: Jersey | null;
  verified: boolean; // written from the signed link of a real order
  date: string; // ISO
};

const LONG = 220;

/** First in-stock size for a quick add, else the first listed size. */
function defaultSize(j: Jersey): string {
  return SIZES.find((s) => j.sizes.includes(s) && sizeInStock(j, s)) ?? j.sizes[0] ?? "M";
}

export function Stars({ rating, size = 14 }: { rating: number; size?: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-hidden>
      {[1, 2, 3, 4, 5].map((n) => (
        <StarIcon key={n} width={size} height={size} className={cn(n <= Math.round(rating) ? "text-ink" : "text-line")} />
      ))}
    </span>
  );
}

function Card({ r, locale }: { r: ReviewCard; locale: string }) {
  const t = useTranslations("reviews");
  const [open, setOpen] = useState(false);
  const [added, setAdded] = useState(false);
  const long = r.text.length > LONG;
  const p = r.product;
  const out = !p || p.stock <= 0;
  const when = new Date(r.date).toLocaleDateString(locale, { month: "short", year: "numeric" });

  function add() {
    if (!p) return;
    addToCart({ jersey: p, size: defaultSize(p), patch: "none", quantity: 1, imageUrl: galleryImages(p)[0] ?? p.imageUrl ?? null });
    setAdded(true);
    setTimeout(() => setAdded(false), 1600);
  }

  return (
    <li className="relative flex w-[82%] shrink-0 snap-start flex-col border border-line bg-card sm:w-[320px] lg:w-[340px]">
      {/* Same height for every card: the customer's own photo, else the
          reviewed shirt's photo / graphic, else a plain quote panel. */}
      <div className="aspect-square overflow-hidden bg-cloud">
        {r.photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            {...imgProps(r.photo, "(min-width: 640px) 340px, 82vw")}
            alt={t("photoBy", { author: r.author })}
            loading="lazy"
            className="h-full w-full object-cover"
          />
        ) : p ? (
          <ProductImage
            imageUrl={p.imageUrl}
            colorway={p.colorway}
            title={p.title}
            seed={`review-top-${r.id}`}
            sizes="(min-width: 640px) 340px, 82vw"
            className="h-full w-full p-8"
            imgClassName="h-full w-full object-cover"
          />
        ) : (
          <span aria-hidden className="display flex h-full w-full items-center justify-center text-[120px] leading-none text-line">
            “
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center justify-between gap-3">
          <span className="flex items-center gap-2">
            <Stars rating={r.rating} />
            <span className="sr-only">{t("ratingOf", { rating: r.rating })}</span>
          </span>
          {r.verified && (
            <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.1em] text-mute">
              <CheckIcon width={11} height={11} aria-hidden />
              {t("verified")}
            </span>
          )}
        </div>

        {r.title && <p className="mt-4 text-[15px] font-semibold leading-snug text-ink">{r.title}</p>}
        <p className={cn("mt-2 text-[14px] leading-relaxed text-mute", !open && long && "line-clamp-5")}>
          “{r.text}”
        </p>
        {long && (
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            className="mt-2 self-start font-mono text-[10px] uppercase tracking-[0.12em] text-ink underline underline-offset-4"
          >
            {open ? t("readLess") : t("readMore")}
          </button>
        )}

        <p className="mt-4 font-mono text-[11px] uppercase tracking-[0.12em] text-faint">
          {r.author} · {when}
        </p>

        <div className="mt-auto pt-5">
          <div className="flex items-center gap-3 border-t border-line pt-4">
            {p ? (
              <>
                <Link href={`/product/${p.slug}`} className="flex min-w-0 flex-1 items-center gap-3 hover:opacity-80">
                  <span className="block h-12 w-12 shrink-0 overflow-hidden bg-cloud">
                    <ProductImage
                      imageUrl={p.imageUrl}
                      colorway={p.colorway}
                      title={p.title}
                      seed={`review-${r.id}`}
                      sizes="48px"
                      className="h-full w-full p-1"
                      imgClassName="h-full w-full object-cover"
                    />
                  </span>
                  <span className="min-w-0">
                    <span className="block font-mono text-[9px] uppercase tracking-[0.12em] text-faint">{t("reviewed")}</span>
                    <span className="block truncate text-[13px] text-ink">{p.title}</span>
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={add}
                  disabled={out}
                  aria-label={`${t("addToBag")} — ${p.title}`}
                  className={cn(
                    "inline-flex h-9 shrink-0 items-center justify-center px-3 font-mono text-[10px] uppercase tracking-[0.12em] transition-colors",
                    out ? "cursor-not-allowed border border-line text-faint" : "bg-ink text-on-ink hover:opacity-85",
                  )}
                >
                  {out ? t("outOfStock") : added ? t("added") : t("add")}
                </button>
              </>
            ) : (
              <span className="min-w-0">
                <span className="block font-mono text-[9px] uppercase tracking-[0.12em] text-faint">{t("reviewed")}</span>
                <span className="block truncate text-[13px] text-ink">{r.productName}</span>
              </span>
            )}
          </div>
        </div>
      </div>
    </li>
  );
}

/** Horizontal, swipeable rail of review cards with arrows on larger screens. */
export function ReviewRail({ reviews, locale }: { reviews: ReviewCard[]; locale: string }) {
  const t = useTranslations("reviews");
  const ref = useRef<HTMLUListElement>(null);
  const move = (dir: 1 | -1) => {
    const el = ref.current;
    if (!el) return;
    const card = el.querySelector("li");
    const step = card ? card.getBoundingClientRect().width + 16 : el.clientWidth * 0.8;
    el.scrollBy({ left: dir * step, behavior: "smooth" });
  };

  return (
    <div>
      {reviews.length > 1 && (
        <div className="mb-4 hidden justify-end gap-2 sm:flex">
          {([-1, 1] as const).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => move(d)}
              aria-label={d < 0 ? t("prev") : t("next")}
              className="inline-flex h-10 w-10 items-center justify-center border border-line-strong text-ink transition-colors hover:bg-ink hover:text-on-ink"
            >
              <ArrowRightIcon width={16} height={16} className={d < 0 ? "rotate-180" : undefined} />
            </button>
          ))}
        </div>
      )}
      <ul
        ref={ref}
        className="no-scrollbar -mx-4 flex snap-x snap-mandatory items-stretch gap-4 overflow-x-auto scroll-px-4 px-4 pb-1 sm:mx-0 sm:scroll-px-0 sm:px-0"
      >
        {reviews.map((r) => (
          <Card key={r.id} r={r} locale={locale} />
        ))}
      </ul>
    </div>
  );
}
