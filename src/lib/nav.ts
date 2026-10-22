/**
 * Primary navigation. Each `key` maps to a label under `nav.links` in the
 * message catalogues; `slug` is the locale-aware listing path.
 */
export const NAV_LINKS = [
  { key: "new", slug: "new-arrivals" },
  { key: "jerseys", slug: "jerseys" },
  { key: "clubs", slug: "clubs" },
  { key: "national", slug: "national-teams" },
  { key: "retro", slug: "retro" },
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
