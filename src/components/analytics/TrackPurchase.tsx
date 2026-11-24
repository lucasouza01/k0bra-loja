"use client";

import { useEffect } from "react";
import { track } from "@/lib/track-client";
import { pixelPurchase } from "@/lib/pixels";

/**
 * Fires a single `purchase` analytics event on the thank-you page once the
 * order is PAID. De-duped per order in localStorage so a page refresh doesn't
 * count twice. Renders nothing.
 */
export function TrackPurchase({ value, orderRef }: { value: number; orderRef: string }) {
  useEffect(() => {
    try {
      const key = `k0bra.purch.${orderRef}`;
      if (localStorage.getItem(key)) return;
      localStorage.setItem(key, "1");
    } catch {
      /* ignore storage errors — still track below */
    }
    track("purchase", { value, ref: orderRef, path: "/checkout/complete" });
    pixelPurchase(value, orderRef);
  }, [value, orderRef]);
  return null;
}
