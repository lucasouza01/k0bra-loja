import { defineRouting } from "next-intl/routing";

/**
 * Supported locales for the K0bra storefront.
 * `en` is the default and is served without a path prefix; every other locale
 * is prefixed (e.g. `/pt`, `/es/jackets`). Browser language is auto-detected
 * by the proxy (middleware) on first visit.
 */
export const routing = defineRouting({
  locales: ["en", "pt", "es", "fr"],
  defaultLocale: "en",
  localePrefix: "as-needed",
});

export type Locale = (typeof routing.locales)[number];
