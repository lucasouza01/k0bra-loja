import "server-only";
import { cookies, headers } from "next/headers";
import { currencyForCountry } from "./currency";
import { ipCountry } from "./geo";

/**
 * EUR → other-currency rates for the approximate price display. Free, keyless
 * source with ~160 currencies; cached in the data cache for 12 h. Any failure
 * returns {} and the store simply shows euro prices (never a made-up value).
 */
const RATES_URL = process.env.FX_RATES_URL || "https://open.er-api.com/v6/latest/EUR";

export async function getEurRates(): Promise<Record<string, number>> {
  try {
    const res = await fetch(RATES_URL, { next: { revalidate: 43200, tags: ["fx-rates"] } });
    if (!res.ok) return {};
    const data = (await res.json()) as { result?: string; rates?: Record<string, number> };
    if (data.result && data.result !== "success") return {};
    return data.rates ?? {};
  } catch {
    return {};
  }
}

export const CURRENCY_COOKIE = "k0bra.currency";

export type DisplayCurrency = {
  /** Currency shown next to euro prices, or null for euro-only. */
  currency: string | null;
  /** 1 EUR = rate × currency. */
  rate: number | null;
  /** Visitor country (for number formatting), when known. */
  country: string | null;
  /** True when the customer picked it (vs. detected from their country). */
  chosen: boolean;
  /** Currencies the selector can offer. */
  options: string[];
};

/**
 * The visitor's display currency: the one they picked in the footer selector
 * (cookie; "EUR" = euro only), else their country's (edge geo header).
 */
export async function getDisplayCurrency(): Promise<DisplayCurrency> {
  const [h, c, rates] = await Promise.all([headers(), cookies(), getEurRates()]);
  const country = ipCountry(h);
  const picked = c.get(CURRENCY_COOKIE)?.value?.toUpperCase() || null;
  const options = Object.keys(rates).filter((k) => k !== "EUR").sort();
  const wanted = picked ?? currencyForCountry(country);
  const rate = wanted && wanted !== "EUR" ? rates[wanted] : undefined;
  return {
    currency: rate ? wanted : null,
    rate: rate ?? null,
    country,
    chosen: !!picked,
    options,
  };
}
