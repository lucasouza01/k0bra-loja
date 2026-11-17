"use client";

import { useTranslations } from "next-intl";
import { PlusIcon } from "@/components/ui/Icons";
import { addToCart } from "@/cart/store";
import { SIZES, galleryImages, sizeInStock, type Jersey } from "@/data/catalog";
import { cn } from "@/lib/cn";

/** First in-stock size for a quick add, else the first listed size. */
function defaultSize(j: Jersey): string {
  return SIZES.find((s) => j.sizes.includes(s) && sizeInStock(j, s)) ?? j.sizes[0] ?? "M";
}

/** Round "+" button on a product card: quick-adds the default in-stock size. */
export function QuickAddButton({ jersey, className }: { jersey: Jersey; className?: string }) {
  const t = useTranslations("product");
  const out = jersey.stock <= 0;
  return (
    <button
      type="button"
      disabled={out}
      aria-label={t("addToCart")}
      onClick={() =>
        addToCart({
          jersey,
          size: defaultSize(jersey),
          patch: "none",
          quantity: 1,
          imageUrl: galleryImages(jersey)[0] ?? jersey.imageUrl ?? null,
        })
      }
      className={cn(
        "inline-flex h-9 w-9 items-center justify-center rounded-full bg-ink text-on-ink shadow-md transition-colors hover:bg-ink-2 disabled:cursor-not-allowed disabled:opacity-40",
        className,
      )}
    >
      <PlusIcon width={16} height={16} />
    </button>
  );
}
