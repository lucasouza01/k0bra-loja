"use client";

import { useTranslations, useLocale } from "next-intl";
import { ProductImage } from "@/components/ui/ProductImage";
import { addToCart } from "@/cart/store";
import {
  SIZES,
  effectivePrice,
  formatPrice,
  galleryImages,
  sizeInStock,
  type Jersey,
} from "@/data/catalog";
import type { RecentOrderView } from "@/lib/recent";
import { cn } from "@/lib/cn";

/** First in-stock size for a quick add, else the first listed size. */
function defaultSize(j: Jersey): string {
  return SIZES.find((s) => j.sizes.includes(s) && sizeInStock(j, s)) ?? j.sizes[0] ?? "M";
}

function add(j: Jersey) {
  addToCart({
    jersey: j,
    size: defaultSize(j),
    patch: "none",
    quantity: 1,
    imageUrl: galleryImages(j)[0] ?? j.imageUrl ?? null,
  });
}

const STATUS_TONE: Record<string, string> = {
  delivered: "bg-ink text-on-ink",
  shipped: "bg-ink text-on-ink",
  processing: "border border-line-strong text-ink",
  pending: "border border-line-strong text-ink",
};

export function RecentOrderCard({ order }: { order: RecentOrderView }) {
  const t = useTranslations("recent");
  const locale = useLocale();
  const dateLabel = new Date(order.date).toLocaleDateString(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const matched = order.items.filter((i) => i.product).map((i) => i.product!) as Jersey[];

  return (
    <article className="border border-line bg-card">
      {/* Order header (no customer data — privacy) */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
        <div className="flex items-center gap-3">
          <span className="font-mono text-sm text-ink">{order.number}</span>
          <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-faint">{dateLabel}</span>
          <span className={cn("px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.1em]", STATUS_TONE[order.status] ?? "border border-line text-mute")}>
            {t(`statuses.${order.status}`)}
          </span>
        </div>
        {matched.length > 0 && (
          <button
            type="button"
            onClick={() => matched.forEach(add)}
            className="h-9 bg-ink px-4 font-mono text-[11px] uppercase tracking-[0.12em] text-on-ink transition-colors hover:bg-ink-2"
          >
            {t("addAll")}
          </button>
        )}
      </div>

      {/* Items of this order, side by side */}
      <ul className="grid grid-cols-2 gap-4 p-4 sm:grid-cols-3 lg:grid-cols-4">
        {order.items.map((item, i) => {
          const p = item.product;
          return (
            <li key={`${order.number}-${i}`} className="flex flex-col">
              <div className="relative aspect-[4/5] overflow-hidden border border-line bg-cloud">
                {p ? (
                  <ProductImage imageUrl={p.imageUrl} colorway={p.colorway} title={p.title} seed={p.id} className="h-full w-full p-4" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center p-3 text-center font-mono text-[10px] uppercase tracking-[0.1em] text-faint">
                    {t("notInCatalog")}
                  </div>
                )}
              </div>
              <p className="mt-2 truncate text-[13px] text-ink">{p ? p.team : item.name}</p>
              {p ? (
                <>
                  <p className="font-mono text-[11px] text-mute">{formatPrice(effectivePrice(p))}</p>
                  <button
                    type="button"
                    onClick={() => add(p)}
                    className="mt-2 h-9 border border-line-strong font-mono text-[10px] uppercase tracking-[0.12em] text-ink transition-colors hover:bg-ink hover:text-on-ink"
                  >
                    {t("addToBag")}
                  </button>
                </>
              ) : (
                <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.1em] text-faint">{item.name}</p>
              )}
            </li>
          );
        })}
      </ul>
    </article>
  );
}
