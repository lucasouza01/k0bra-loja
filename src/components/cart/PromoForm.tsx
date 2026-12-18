"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useCart } from "@/cart/useCart";
import {
  applyPromo,
  removePromo,
  cartSubtotal,
  cartItemCount,
} from "@/cart/store";
import { applyPromoAction } from "@/app/[locale]/(store)/checkout/actions";
import type { PromoType } from "@/data/catalog";
import { cn } from "@/lib/cn";

/**
 * Promo-code input shared by the cart drawer and checkout summary. The applied
 * code is validated server-side (`applyPromoAction`) and stored on the cart;
 * the discount it yields is re-validated again when the order is placed, so
 * this is display-only and never the authoritative charge.
 */
export function PromoForm({ compact = false, collapsible = false }: { compact?: boolean; collapsible?: boolean }) {
  const t = useTranslations("promo");
  const state = useCart();
  const { promo } = state;
  const [code, setCode] = useState("");
  // Collapsed behind a small link (bag drawer) so the bag stays short on phones.
  const [openForm, setOpenForm] = useState(!collapsible);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<
    null | "invalid" | "expired" | "usedUp" | "minSubtotal"
  >(null);

  async function onApply() {
    const value = code.trim();
    if (!value) return;
    setBusy(true);
    setError(null);
    try {
      const res = await applyPromoAction(value, cartSubtotal(state));
      if (res.ok) {
        applyPromo({
          code: res.rule.code,
          type: res.rule.type as PromoType,
          value: res.rule.value,
          minSubtotalEur: res.rule.minSubtotalEur ?? null,
          freeShipping: res.rule.freeShipping ?? null,
          minItems: res.rule.minItems ?? null,
        });
        setCode("");
      } else {
        setError(res.reason);
      }
    } catch {
      setError("invalid");
    } finally {
      setBusy(false);
    }
  }

  // A code is applied → show it with a Remove action (+ what's still needed).
  if (promo) {
    const missingItems = promo.minItems
      ? Math.max(0, promo.minItems - cartItemCount(state))
      : 0;
    return (
      <div>
        <div
          className={cn(
            "flex items-center justify-between gap-3 border border-ink bg-cloud px-3 py-2.5",
            compact && "text-sm",
          )}
        >
          <span className="flex min-w-0 items-center gap-2">
            <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink">
              {t("applied")}
            </span>
            <span className="truncate font-mono text-xs font-semibold text-ink">
              {promo.code}
            </span>
          </span>
          <button
            type="button"
            onClick={removePromo}
            className="shrink-0 font-mono text-[11px] uppercase tracking-[0.12em] text-mute underline underline-offset-4 transition-colors hover:text-ink"
          >
            {t("remove")}
          </button>
        </div>
        {missingItems > 0 && (
          <p className="mt-2 font-mono text-[11px] uppercase tracking-[0.1em] text-mute">
            {promo.freeShipping
              ? t("addMoreForShipping", { count: missingItems })
              : t("addMoreForDiscount", { count: missingItems })}
          </p>
        )}
      </div>
    );
  }

  if (!openForm) {
    return (
      <button
        type="button"
        onClick={() => setOpenForm(true)}
        className="font-mono text-[11px] uppercase tracking-[0.12em] text-mute underline underline-offset-4 transition-colors hover:text-ink"
      >
        {t("toggle")}
      </button>
    );
  }

  return (
    <div>
      <div className="flex gap-2">
        <input
          autoFocus={collapsible}
          type="text"
          value={code}
          onChange={(e) => {
            setCode(e.target.value);
            if (error) setError(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              onApply();
            }
          }}
          placeholder={t("placeholder")}
          aria-label={t("label")}
          className="h-10 flex-1 border border-line-strong bg-card px-3 font-mono text-xs uppercase tracking-[0.08em] text-ink focus:outline-none focus-visible:outline-2 focus-visible:outline-ink"
        />
        <button
          type="button"
          onClick={onApply}
          disabled={busy || !code.trim()}
          className="h-10 shrink-0 border border-line-strong px-4 font-mono text-[11px] uppercase tracking-[0.14em] text-ink transition-colors hover:bg-ink hover:text-on-ink disabled:opacity-40"
        >
          {busy ? t("applying") : t("apply")}
        </button>
      </div>
      {error && (
        <p className="mt-2 font-mono text-[11px] uppercase tracking-[0.1em] text-[#b4231f]">
          {t(error)}
        </p>
      )}
    </div>
  );
}
