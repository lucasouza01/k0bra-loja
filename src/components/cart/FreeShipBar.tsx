"use client";

import { useTranslations } from "next-intl";
import { FREE_SHIPPING_OVER, formatPrice } from "@/data/catalog";
import { cn } from "@/lib/cn";

/**
 * "Add €45 more for free shipping" with a progress line — the same rule the
 * server applies (`shippingCentsFor`: merchandise subtotal ≥ FREE_SHIPPING_OVER).
 */
export function FreeShipBar({ subtotal, free = false, className }: { subtotal: number; free?: boolean; className?: string }) {
  const t = useTranslations("cart");
  if (!(subtotal > 0)) return null;
  const left = free ? 0 : Math.max(0, FREE_SHIPPING_OVER - subtotal);
  const pct = free ? 100 : Math.min(100, Math.round((subtotal / FREE_SHIPPING_OVER) * 100));
  return (
    <div className={cn("text-[13px]", className)} aria-live="polite">
      <p className="text-ink">{left > 0 ? t("freeShipLeft", { amount: formatPrice(left) }) : t("freeShipDone")}</p>
      <div className="mt-2 h-1.5 w-full overflow-hidden bg-cloud" aria-hidden>
        <div className="h-full bg-ink transition-[width] duration-300 motion-reduce:transition-none" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
