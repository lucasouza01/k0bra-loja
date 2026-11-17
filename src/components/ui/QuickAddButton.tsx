"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { PlusIcon } from "@/components/ui/Icons";
import { addToCart } from "@/cart/store";
import { SIZES, galleryImages, sizeInStock, type Jersey } from "@/data/catalog";
import { cn } from "@/lib/cn";

/** First in-stock size for a quick add, else the first listed size. */
function defaultSize(j: Jersey): string {
  return SIZES.find((s) => j.sizes.includes(s) && sizeInStock(j, s)) ?? j.sizes[0] ?? "M";
}

/**
 * Quick-add to the bag with the default in-stock size. `variant="icon"` is a
 * round "+" (overlay on an image); `variant="pill"` is a labelled button for a
 * card footer. Shows a brief "Added" confirmation and disables when out of stock.
 */
export function QuickAddButton({
  jersey,
  className,
  variant = "icon",
}: {
  jersey: Jersey;
  className?: string;
  variant?: "icon" | "pill";
}) {
  const t = useTranslations("product");
  const out = jersey.stock <= 0;
  const [added, setAdded] = useState(false);

  const add = () => {
    addToCart({
      jersey,
      size: defaultSize(jersey),
      patch: "none",
      quantity: 1,
      imageUrl: galleryImages(jersey)[0] ?? jersey.imageUrl ?? null,
    });
    setAdded(true);
    setTimeout(() => setAdded(false), 1400);
  };

  if (variant === "pill") {
    return (
      <button
        type="button"
        disabled={out}
        onClick={add}
        className={cn(
          "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-ink px-4 font-mono text-[10px] uppercase tracking-[0.12em] text-on-ink transition-colors hover:bg-ink-2 disabled:cursor-not-allowed disabled:opacity-40",
          className,
        )}
      >
        {out ? t("outOfStock") : added ? t("added") : t("addToBag")}
      </button>
    );
  }

  return (
    <button
      type="button"
      disabled={out}
      aria-label={t("addToBag")}
      onClick={add}
      className={cn(
        "inline-flex h-9 w-9 items-center justify-center rounded-full bg-ink text-on-ink shadow-md transition-colors hover:bg-ink-2 disabled:cursor-not-allowed disabled:opacity-40",
        className,
      )}
    >
      <PlusIcon width={16} height={16} />
    </button>
  );
}
