/**
 * Supported display currencies. Phase 1 only *stores* the chosen currency —
 * there is no conversion, so prices continue to render in their base currency.
 */
export const CURRENCIES = ["EUR", "USD", "GBP"] as const;

export type Currency = (typeof CURRENCIES)[number];

export const DEFAULT_CURRENCY: Currency = "EUR";

export const CURRENCY_SYMBOLS: Record<Currency, string> = {
  EUR: "€",
  USD: "$",
  GBP: "£",
};

/** Cookie / localStorage key where the chosen currency is persisted. */
export const CURRENCY_STORAGE_KEY = "k0bra.currency";

export function isCurrency(value: string | null | undefined): value is Currency {
  return !!value && (CURRENCIES as readonly string[]).includes(value);
}
