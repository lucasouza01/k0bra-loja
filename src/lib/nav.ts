/**
 * Primary navigation. Each `key` maps to a label under `nav.links`; `slug` is
 * the locale-aware listing path.
 */
export const NAV_LINKS = [
  { key: "retro", slug: "retro" },
  { key: "national", slug: "nations" },
  { key: "clubs", slug: "clubs" },
  { key: "specials", slug: "specials" },
  { key: "windbreakers", slug: "windbreakers" },
] as const;

/** Footer support column. Labels live under `footer.links`. */
export const FOOTER_SUPPORT = [
  { key: "recent", slug: "recent" },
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

/** The store's social accounts (owner, 12 Dec 2026) — icons in the footer. */
export const SOCIAL_LINKS = [
  { key: "instagram", label: "Instagram", href: "https://www.instagram.com/k0braclub/" },
  { key: "tiktok", label: "TikTok", href: "https://www.tiktok.com/@k0braclub" },
  { key: "youtube", label: "YouTube", href: "https://www.youtube.com/@K0bracclub" },
] as const;
