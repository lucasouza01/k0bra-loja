"use client";

import { useRef } from "react";
import { useTranslations } from "next-intl";
import { ProductCard } from "@/components/ui/ProductCard";
import { ArrowRightIcon } from "@/components/ui/Icons";
import type { Product } from "@/data/placeholder";

/**
 * Horizontal, scroll-snapping product rail (Nike-style). Drag/scroll on touch;
 * prev/next buttons on desktop scroll by ~one viewport of the rail. The
 * scrollbar is hidden via the `.no-scrollbar` utility.
 */
export function ProductCarousel({ products }: { products: Product[] }) {
  const tbadge = useTranslations("badges");
  const tnav = useTranslations("nav.links");
  const tc = useTranslations("carousel");
  const railRef = useRef<HTMLUListElement>(null);

  function scrollByDir(dir: 1 | -1) {
    const el = railRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: "smooth" });
  }

  const arrowBtn =
    "inline-flex h-11 w-11 items-center justify-center border border-line-bright text-bone transition-colors hover:border-bone hover:text-accent";

  return (
    <div className="relative">
      <ul
        ref={railRef}
        className="no-scrollbar flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth pb-1"
      >
        {products.map((product) => (
          <li
            key={product.id}
            className="min-w-[72%] shrink-0 snap-start sm:min-w-[46%] md:min-w-[31%] lg:min-w-[23.5%]"
          >
            <ProductCard
              product={product}
              href={`/${product.collection}`}
              badgeLabel={product.badge ? tbadge(product.badge) : undefined}
              ctaLabel={tnav(product.collection)}
            />
          </li>
        ))}
      </ul>

      <div className="mt-5 hidden justify-end gap-2 md:flex">
        <button type="button" aria-label={tc("prev")} onClick={() => scrollByDir(-1)} className={arrowBtn}>
          <ArrowRightIcon className="rotate-180" />
        </button>
        <button type="button" aria-label={tc("next")} onClick={() => scrollByDir(1)} className={arrowBtn}>
          <ArrowRightIcon />
        </button>
      </div>
    </div>
  );
}
