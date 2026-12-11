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
    <li className="mb-4 break-inside-avoid rounded-2xl border border-line bg-card p-6">
      <Stars rating={r.rating} />
      <span className="sr-only">{t("ratingOf", { rating: r.rating })}</span>
      {r.title && <p className="mt-4 text-[15px] font-semibold leading-snug text-ink">{r.title}</p>}
      <p className={cn("text-[15px] leading-relaxed text-ink/90", r.title ? "mt-1.5" : "mt-4")}>{r.text}</p>

      {r.photo && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          {...imgProps(r.photo, "(min-width: 1024px) 380px, (min-width: 640px) 45vw, 90vw")}
          alt={t("photoBy", { author: r.author })}
          loading="lazy"
          className="mt-4 max-h-80 w-full rounded-xl bg-cloud object-cover"
        />
      )}

      <div className="mt-5 flex items-center gap-2.5">
        <Avatar r={r} />
        <span className="text-[13px] font-medium text-ink">{r.author}</span>
        {r.verified && (
          <span className="inline-flex items-center gap-1 text-[11px] text-faint">
            <CheckIcon width={11} height={11} aria-hidden />
            {t("verified")}
          </span>
        )}
      </div>

      {(r.products.length > 0 || r.unmatched.length > 0) && (
        <p className="mt-3 flex flex-wrap gap-x-3 gap-y-1 font-mono text-[10px] uppercase tracking-[0.1em] text-faint">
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

/**
 * Reviews as a masonry wall (1 / 2 / 3 columns). Long walls start collapsed
 * with a soft fade at the bottom and a "See more" button.
 */
export function ReviewWall({ reviews }: { reviews: ReviewCard[] }) {
  const t = useTranslations("reviews");
  const ref = useRef<HTMLUListElement>(null);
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

  return (
    <div>
      {/* The height limit sits on this box, not on the columns, so the
          columns never re-flow when the wall collapses. */}
      <div
        className={cn(collapsed && "overflow-hidden [mask-image:linear-gradient(to_bottom,black_70%,transparent)]")}
        style={collapsed ? { maxHeight: COLLAPSED } : undefined}
      >
        <ul ref={ref} className="columns-1 gap-4 sm:columns-2 lg:columns-3">
          {reviews.map((r) => (
            <Card key={r.id} r={r} />
          ))}
        </ul>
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
