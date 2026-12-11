"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { StarIcon, CheckIcon } from "@/components/ui/Icons";
import type { Jersey } from "@/data/catalog";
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
  products: Jersey[]; // shirts found in the catalogue
  unmatched: string[]; // names typed in the admin that match no product
  verified: boolean; // written from the signed link of a real order
};

/** Collapsed height of the wall before "See more" (px). */
const COLLAPSED = 640;

export function Stars({ rating, size = 14 }: { rating: number; size?: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-hidden>
      {[1, 2, 3, 4, 5].map((n) => (
        <StarIcon key={n} width={size} height={size} className={cn(n <= Math.round(rating) ? "text-ink" : "text-line")} />
      ))}
    </span>
  );
}

/** Small round picture next to the name: the review photo, else the shirt's, else the initial. */
function Avatar({ r }: { r: ReviewCard }) {
  const src = r.photo || r.products[0]?.imageUrl || null;
  if (!src) {
    return (
      <span aria-hidden className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-cloud text-[11px] font-semibold text-ink">
        {r.author.trim().charAt(0).toUpperCase() || "·"}
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img {...imgProps(src, "28px")} alt="" loading="lazy" className="h-7 w-7 shrink-0 rounded-full bg-cloud object-cover" />
  );
}

function Card({ r }: { r: ReviewCard }) {
  const t = useTranslations("reviews");
  return (
    <li className="rounded-2xl border border-line bg-card p-3.5 lg:p-6">
      <Stars rating={r.rating} size={12} />
      <span className="sr-only">{t("ratingOf", { rating: r.rating })}</span>
      {r.title && <p className="mt-3 text-[13px] font-semibold leading-snug text-ink lg:mt-4 lg:text-[15px]">{r.title}</p>}
      <p className={cn("break-words text-[13px] leading-relaxed text-ink/90 lg:text-[15px]", r.title ? "mt-1.5" : "mt-3 lg:mt-4")}>{r.text}</p>

      {r.photo && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          {...imgProps(r.photo, "(min-width: 1024px) 380px, (min-width: 640px) 30vw, 45vw")}
          alt={t("photoBy", { author: r.author })}
          loading="lazy"
          className="mt-3 max-h-56 w-full rounded-xl bg-cloud object-cover lg:mt-4 lg:max-h-80"
        />
      )}

      <div className="mt-4 flex flex-wrap items-center gap-x-2.5 gap-y-1 lg:mt-5">
        <Avatar r={r} />
        <span className="min-w-0 break-words text-[12px] font-medium text-ink lg:text-[13px]">{r.author}</span>
        {r.verified && (
          <span className="inline-flex items-center gap-1 text-[10px] text-faint lg:text-[11px]">
            <CheckIcon width={11} height={11} aria-hidden />
            {t("verified")}
          </span>
        )}
      </div>

      {(r.products.length > 0 || r.unmatched.length > 0) && (
        <p className="mt-3 flex flex-wrap gap-x-3 gap-y-1 break-words font-mono text-[9px] uppercase tracking-[0.08em] text-faint lg:text-[10px] lg:tracking-[0.1em]">
          {r.products.map((p) => (
            <Link key={p.id} href={`/product/${p.slug}`} className="underline-offset-4 hover:text-ink hover:underline">
              {p.title} →
            </Link>
          ))}
          {r.unmatched.map((n) => (
            <span key={n}>{n}</span>
          ))}
        </p>
      )}
    </li>
  );
}

/** Rough height of a card, to balance the columns. */
function weight(r: ReviewCard): number {
  return 120 + r.text.length + (r.title ? 30 : 0) + (r.photo ? 260 : 0) + (r.products.length + r.unmatched.length) * 20;
}

/** Split the reviews into `n` columns, each card to the shortest column (order kept per column). */
function split(reviews: ReviewCard[], n: number): ReviewCard[][] {
  const cols: ReviewCard[][] = Array.from({ length: n }, () => []);
  const h = new Array(n).fill(0);
  for (const r of reviews) {
    const i = h.indexOf(Math.min(...h));
    cols[i].push(r);
    h[i] += weight(r);
  }
  return cols;
}

/** Columns side by side, staggered like the owner's reference: with 2 columns
 * the 2nd starts lower; with 3 the middle one starts higher. */
function Columns({ reviews, n, className }: { reviews: ReviewCard[]; n: 2 | 3; className: string }) {
  return (
    <div className={cn("items-start gap-3 lg:gap-4", className)}>
      {split(reviews, n).map((col, i) => (
        <ul
          key={i}
          className={cn(
            "flex min-w-0 flex-1 flex-col gap-3 lg:gap-4",
            n === 2 && i === 1 && "pt-10",
            n === 3 && i !== 1 && "pt-12",
          )}
        >
          {col.map((r) => (
            <Card key={r.id} r={r} />
          ))}
        </ul>
      ))}
    </div>
  );
}

/**
 * Reviews as a staggered masonry wall: 2 columns on phones, 3 on
 * tablets and desktop (both rendered, one hidden by CSS — no layout jump). Long walls
 * start collapsed with a soft fade at the bottom and a "See all" button.
 */
export function ReviewWall({ reviews }: { reviews: ReviewCard[] }) {
  const t = useTranslations("reviews");
  const ref = useRef<HTMLDivElement>(null);
  const [tall, setTall] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const check = () => setTall(el.offsetHeight > COLLAPSED + 80);
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const collapsed = tall && !open;
  const many = reviews.length > 1;

  return (
    <div>
      {/* The height limit sits on this box, not on the columns. */}
      <div
        className={cn(collapsed && "overflow-hidden [mask-image:linear-gradient(to_bottom,black_70%,transparent)]")}
        style={collapsed ? { maxHeight: COLLAPSED } : undefined}
      >
        <div ref={ref}>
          {many ? (
            <>
              <Columns reviews={reviews} n={2} className="flex sm:hidden" />
              <Columns reviews={reviews} n={reviews.length > 2 ? 3 : 2} className="hidden sm:flex" />
            </>
          ) : (
            <ul className="mx-auto max-w-md">
              {reviews.map((r) => (
                <Card key={r.id} r={r} />
              ))}
            </ul>
          )}
        </div>
      </div>
      {tall && (
        <div className="mt-6 flex justify-center">
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            className="inline-flex h-10 items-center justify-center border border-line-strong px-6 font-mono text-[11px] uppercase tracking-[0.14em] text-ink transition-colors hover:bg-ink hover:text-on-ink"
          >
            {open ? t("seeLess") : t("seeMore", { count: reviews.length })}
          </button>
        </div>
      )}
    </div>
  );
}
