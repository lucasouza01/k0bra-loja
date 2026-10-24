/**
 * Primary navigation. Each `key` maps to a label under `nav.links`; `slug` is
 * the locale-aware listing path.
 */
export const NAV_LINKS = [
  { key: "new", slug: "new-arrivals" },
  { key: "jerseys", slug: "jerseys" },
  { key: "collections", slug: "collections" },
  { key: "clubs", slug: "clubs" },
  { key: "national", slug: "national-teams" },
  { key: "retro", slug: "retro" },
] as const;

/** Footer support column. Labels live under `footer.links`. */
export const FOOTER_SUPPORT = [
  { key: "contact", slug: "contact" },
  { key: "about", slug: "about" },
  { key: "faq", slug: "faq" },
  { key: "sizeGuide", slug: "size-guide" },
  { key: "shipping", slug: "shipping" },
  { key: "returns", slug: "returns" },
  { key: "track", slug: "track-order" },
] as const;

export const FOOTER_LEGAL = [
  { key: "terms", slug: "terms" },
  { key: "privacy", slug: "privacy" },
  { key: "cookies", slug: "cookies" },
] as const;
