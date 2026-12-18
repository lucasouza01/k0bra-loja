"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { ProductImage } from "@/components/ui/ProductImage";
import { addToCart } from "@/cart/store";
import { recommendAction } from "@/app/[locale]/(store)/product/recommend-action";
import { SIZES, effectivePrice, formatPrice, galleryImages, sizeInStock, type Jersey } from "@/data/catalog";

/** The size already in the bag when this shirt has it in stock, else the first in-stock size. */
function pickSize(j: Jersey, preferred?: string): string {
  if (preferred && j.sizes.includes(preferred) && sizeInStock(j, preferred)) return preferred;
  return SIZES.find((s) => j.sizes.includes(s) && sizeInStock(j, s)) ?? j.sizes[0] ?? "M";
}

/**
 * "Complete the look" in the bag: up to 3 shirts close to the last one added
 * (same engine as "Recommended for You"), one tap adds it in the same size.
 * Only real catalogue items — no urgency, no invented discount.
 */
export function BagSuggestions({ productId, size, inBag }: { productId: string; size?: string; inBag: string[] }) {
  const t = useTranslations("cart");
  const [items, setItems] = useState<Jersey[]>([]);
  const [added, setAdded] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    recommendAction(productId)
      .then((r) => live && setItems(r.items.map((i) => i.product)))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [productId]);

  const shown = items.filter((j) => !inBag.includes(j.id) && j.stock > 0).slice(0, 3);
  if (!shown.length) return null;

  return (
    <div className="border-t border-line px-4 py-3 sm:px-5 sm:py-4">
      <p className="mb-3 font-mono text-[11px] uppercase tracking-[0.14em] text-mute">{t("suggestTitle")}</p>
      <ul className="grid grid-cols-3 gap-3">
        {shown.map((j) => (
          <li key={j.id} className="min-w-0">
            <div className="aspect-square overflow-hidden bg-cloud">
              <ProductImage imageUrl={galleryImages(j)[0] ?? j.imageUrl} colorway={j.colorway} title={j.title} seed={j.id} sizes="120px" className="h-full w-full p-2" />
            </div>
            <p className="mt-1.5 truncate text-[12px] font-semibold text-ink">{j.team}</p>
            <p className="font-mono text-[11px] text-mute">{formatPrice(effectivePrice(j))}</p>
            <button
              type="button"
              onClick={() => {
                const s = pickSize(j, size);
                addToCart({ jersey: j, size: s, patch: "none", quantity: 1, imageUrl: galleryImages(j)[0] ?? j.imageUrl ?? null });
                setAdded(j.id);
              }}
              className="mt-1.5 h-8 w-full border border-line-strong font-mono text-[10px] uppercase tracking-[0.12em] text-ink transition-colors hover:bg-ink hover:text-on-ink"
            >
              {added === j.id ? "✓" : `+ ${pickSize(j, size)}`}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
