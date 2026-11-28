/**
 * Approximate local-currency display. The store charges in EUR only; for
 * visitors outside the euro area we show an indicative "≈ R$ 290" next to the
 * euro price (rates refreshed every 12 h). Pure data + helpers — safe on the
 * client; the rate fetch lives in `currency-rates.ts` (server-only).
 */

/** ISO 3166-1 alpha-2 country → ISO 4217 currency. */
const COUNTRY_CURRENCY: Record<string, string> = {
  // Euro area + microstates / territories using the euro
  AT: "EUR", BE: "EUR", HR: "EUR", CY: "EUR", EE: "EUR", FI: "EUR", FR: "EUR", DE: "EUR", GR: "EUR",
  IE: "EUR", IT: "EUR", LV: "EUR", LT: "EUR", LU: "EUR", MT: "EUR", NL: "EUR", PT: "EUR", SK: "EUR",
  SI: "EUR", ES: "EUR", AD: "EUR", MC: "EUR", SM: "EUR", VA: "EUR", ME: "EUR", XK: "EUR", GP: "EUR",
  MQ: "EUR", GF: "EUR", RE: "EUR", YT: "EUR", PM: "EUR", BL: "EUR", MF: "EUR", AX: "EUR",
  // Europe (non-euro)
  GB: "GBP", GG: "GBP", JE: "GBP", IM: "GBP", CH: "CHF", LI: "CHF", NO: "NOK", SE: "SEK", DK: "DKK",
  FO: "DKK", GL: "DKK", IS: "ISK", PL: "PLN", CZ: "CZK", HU: "HUF", RO: "RON", BG: "BGN", RS: "RSD",
  BA: "BAM", MK: "MKD", AL: "ALL", MD: "MDL", UA: "UAH", BY: "BYN", RU: "RUB", TR: "TRY", GE: "GEL",
  AM: "AMD", AZ: "AZN", GI: "GIP",
  // Americas
  US: "USD", PR: "USD", EC: "USD", SV: "USD", PA: "USD", CA: "CAD", MX: "MXN", BR: "BRL", AR: "ARS",
  CL: "CLP", CO: "COP", PE: "PEN", UY: "UYU", PY: "PYG", BO: "BOB", VE: "VES", CR: "CRC", GT: "GTQ",
  HN: "HNL", NI: "NIO", DO: "DOP", CU: "CUP", JM: "JMD", TT: "TTD", BS: "BSD", BB: "BBD", BZ: "BZD",
  HT: "HTG", GY: "GYD", SR: "SRD", AW: "AWG", CW: "ANG", KY: "KYD", BM: "BMD",
  // Africa
  MA: "MAD", DZ: "DZD", TN: "TND", EG: "EGP", LY: "LYD", NG: "NGN", GH: "GHS", SN: "XOF", CI: "XOF",
  ML: "XOF", BF: "XOF", NE: "XOF", TG: "XOF", BJ: "XOF", GW: "XOF", CM: "XAF", GA: "XAF", CG: "XAF",
  TD: "XAF", CF: "XAF", GQ: "XAF", ZA: "ZAR", NA: "NAD", BW: "BWP", KE: "KES", TZ: "TZS", UG: "UGX",
  RW: "RWF", ET: "ETB", AO: "AOA", MZ: "MZN", CV: "CVE", ST: "STN", ZM: "ZMW", ZW: "USD", MU: "MUR",
  MG: "MGA", SD: "SDG", CD: "CDF", GN: "GNF", SL: "SLE", LR: "LRD", GM: "GMD", MW: "MWK", SC: "SCR",
  // Middle East & Asia
  AE: "AED", SA: "SAR", QA: "QAR", KW: "KWD", BH: "BHD", OM: "OMR", JO: "JOD", LB: "LBP", IL: "ILS",
  IQ: "IQD", IR: "IRR", IN: "INR", PK: "PKR", BD: "BDT", LK: "LKR", NP: "NPR", CN: "CNY", HK: "HKD",
  MO: "MOP", TW: "TWD", JP: "JPY", KR: "KRW", SG: "SGD", MY: "MYR", TH: "THB", VN: "VND", ID: "IDR",
  PH: "PHP", KH: "KHR", LA: "LAK", MM: "MMK", MN: "MNT", KZ: "KZT", UZ: "UZS", KG: "KGS", TJ: "TJS",
  TM: "TMT", AF: "AFN", MV: "MVR", BN: "BND",
  // Oceania
  AU: "AUD", NZ: "NZD", FJ: "FJD", PG: "PGK",
};

export function currencyForCountry(country: string | null | undefined): string | null {
  if (!country) return null;
  return COUNTRY_CURRENCY[country.toUpperCase()] ?? null;
}

/** Format an approximate amount ("≈ R$ 290") in `currency`, for `locale`/`country`. */
export function formatApprox(eur: number, rate: number, currency: string, locale: string, country?: string | null): string {
  const value = eur * rate;
  const tag = country ? `${locale}-${country.toUpperCase()}` : locale;
  const digits = value >= 100 ? 0 : 2;
  try {
    return new Intl.NumberFormat(tag, {
      style: "currency",
      currency,
      maximumFractionDigits: digits,
      minimumFractionDigits: digits,
    }).format(value);
  } catch {
    return `${currency} ${value.toFixed(digits)}`;
  }
}
