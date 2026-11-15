import { defineRouting } from "next-intl/routing";

/**
 * Supported locales for the K0bra storefront.
 * `en` is the default and is served without a path prefix; every other locale
 * is prefixed (e.g. `/pt`, `/es/jackets`). Locale is NOT auto-detected: every
 * visitor, from any country, lands on English by default and can switch
 * manually with the locale switcher (which navigates to a prefixed URL).
 */
export const routing = defineRouting({
  locales: ["en", "pt", "es", "fr"],
  defaultLocale: "en",
  localePrefix: "as-needed",
  localeDetection: false,
});

export type Locale = (typeof routing.locales)[number];
