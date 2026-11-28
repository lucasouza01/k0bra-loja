"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { applyPromo } from "@/cart/store";
import { applyPromoAction } from "@/app/[locale]/(store)/checkout/actions";
import type { PromoType } from "@/data/catalog";

/** Query params a partner link may carry the code in (`?ref=` is the one we hand out). */
const PARAMS = ["ref", "code", "promo"] as const;

/**
 * Partner links: `k0bra.store/?ref=CODE` applies that promo code to the bag
 * automatically, so a follower coming from a story never has to type it. The
 * code is validated server-side exactly like the manual promo field (and again
 * at order placement), so an invalid or expired link simply does nothing. The
 * param is then stripped from the address bar so a shared URL stays clean.
 */
export function RefCapture() {
  const t = useTranslations("promo");
  const [applied, setApplied] = useState<string | null>(null);

  useEffect(() => {
    let url: URL;
    try {
      url = new URL(window.location.href);
    } catch {
      return;
    }
    const key = PARAMS.find((k) => url.searchParams.get(k));
    if (!key) return;
    const code = (url.searchParams.get(key) ?? "").trim().slice(0, 40);
    for (const k of PARAMS) url.searchParams.delete(k);
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    if (!code) return;

    // No subtotal: the bag may still be empty on arrival. A min-spend code is
    // gated by the cart as items are added and re-checked at order placement.
    applyPromoAction(code)
      .then((res) => {
        if (!res.ok) return;
        applyPromo({
          code: res.rule.code,
          type: res.rule.type as PromoType,
          value: res.rule.value,
          minSubtotalEur: res.rule.minSubtotalEur ?? null,
          freeShipping: res.rule.freeShipping ?? null,
        });
        setApplied(res.rule.code);
      })
      .catch(() => {
        /* offline / server error — the customer can still type the code */
      });
  }, []);

  useEffect(() => {
    if (!applied) return;
    const id = setTimeout(() => setApplied(null), 6000);
    return () => clearTimeout(id);
  }, [applied]);

  if (!applied) return null;

  return (
    <div
      role="status"
      className="band fixed inset-x-4 top-4 z-[80] mx-auto flex max-w-md items-center justify-between gap-4 border border-white/20 bg-ink px-4 py-3 text-on-ink shadow-lg"
    >
      <p className="text-sm leading-snug">{t("linkApplied", { code: applied })}</p>
      <button
        type="button"
        onClick={() => setApplied(null)}
        className="shrink-0 font-mono text-[11px] uppercase tracking-[0.12em] text-on-ink/70 underline underline-offset-4 hover:text-on-ink"
      >
        {t("close")}
      </button>
    </div>
  );
}
