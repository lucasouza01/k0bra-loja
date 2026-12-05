"use client";

import { createContext, useContext, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { formatApprox } from "@/lib/currency";
import { cn } from "@/lib/cn";

type Ctx = { currency: string | null; rate: number | null; country: string | null };
const CurrencyCtx = createContext<Ctx>({ currency: null, rate: null, country: null });

/** Provides the visitor's display currency (from the store layout). */
export function CurrencyProvider({ value, children }: { value: Ctx; children: ReactNode }) {
  return <CurrencyCtx.Provider value={value}>{children}</CurrencyCtx.Provider>;
}

export function useDisplayCurrency(): Ctx {
  return useContext(CurrencyCtx);
}

/**
 * "≈ R$ 290" — the approximate value of a euro amount in the visitor's currency.
 * Renders nothing for euro visitors or when no rate is available. Always marked
 * as approximate (≈); the store charges in EUR.
 */
export function ApproxPrice({ eur, className }: { eur: number; className?: string }) {
  const { currency, rate, country } = useContext(CurrencyCtx);
  const locale = useLocale();
  const t = useTranslations("currency");
  if (!currency || !rate || !(eur > 0)) return null;
  const text = formatApprox(eur, rate, currency, locale, country);
  return (
    <span className={cn("font-mono text-[11px] text-faint", className)} title={t("approxTitle")}>
      ≈ {text}
    </span>
  );
}

/** Note shown at checkout when an approximate currency is displayed. */
export function ChargedInEurNote({ className }: { className?: string }) {
  const { currency } = useContext(CurrencyCtx);
  const t = useTranslations("currency");
  if (!currency) return null;
  return <p className={cn("text-[11px] leading-relaxed text-faint", className)}>{t("chargedInEur", { currency })}</p>;
}
