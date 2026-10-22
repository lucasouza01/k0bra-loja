/**
 * Primary navigation = the six storefront collections. The `key` maps to a
 * label under `nav.links` in the message catalogues; `slug` is the locale-aware
 * path (resolved to the collection placeholder page in Phase 1).
 */
export const NAV_LINKS = [
  { key: "drops", slug: "drops" },
  { key: "retro", slug: "retro" },
  { key: "nations", slug: "nations" },
  { key: "jackets", slug: "jackets" },
  { key: "essentials", slug: "essentials" },
  { key: "sale", slug: "sale" },
] as const;

/** Footer helper columns. Each key maps to a label + a placeholder page route. */
export const FOOTER_HELP = [
  { key: "shipping", slug: "shipping" },
  { key: "returns", slug: "returns" },
  { key: "faq", slug: "faq" },
  { key: "contact", slug: "contact" },
] as const;

export const FOOTER_LEGAL = [
  { key: "terms", slug: "terms" },
  { key: "privacy", slug: "privacy" },
  { key: "cookies", slug: "cookies" },
] as const;
