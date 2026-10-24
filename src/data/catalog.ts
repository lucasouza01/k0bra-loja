/**
 * Static mock catalogue for the visual storefront. Everything here is invented:
 * no real clubs, national teams, crests, federations, sponsors or brands, and no
 * claims about licensing, authenticity, stock accuracy or product performance.
 * This is demonstration data only — NOT a secure, persistent database. Prices,
 * stock and product copy are illustrative.
 *
 * UI labels (categories, kit names, section copy, filters, patch names) are
 * translated via the message files. Product-level copy (team, title, season,
 * description) is kept here as base English brand copy, shown as-is.
 */

export type Pattern = "plain" | "stripes" | "hoops" | "sash" | "halves";

export type Colorway = {
  primary: string;
  secondary: string;
  number: string;
  numberColor: string;
  pattern: Pattern;
};

export type Kit = "home" | "away" | "third" | "retro";
export type CategoryId = "club" | "national" | "retro";
export type PatchId = "none" | "local" | "continental";

export type Jersey = {
  id: string;
  slug: string;
  title: string;
  team: string;
  description: string;
  category: CategoryId;
  /** Extra category slugs beyond the primary — a product can be in several. */
  categories?: string[] | null;
  kit: Kit;
  season: string;
  priceEur: number;
  /** Optional sale price (when set and below priceEur, the product is on sale). */
  salePriceEur?: number | null;
  /** Optional cost price (admin-only; powers margin reporting). */
  costEur?: number | null;
  /** Optional stock-keeping unit. */
  sku?: string | null;
  /** Publication state: "active" (public), "draft" or "archived" (hidden). */
  status?: ProductStatus;
  /** Club/nation collection this belongs to, e.g. "AC Milan", "Portugal". */
  collection?: string | null;
  /** League/competition, e.g. "Serie A", "National Teams". */
  league?: string | null;
  /** Optional primary product photo URL; falls back to the generated graphic. */
  imageUrl?: string | null;
  /** Optional gallery of photo URLs (front, back, detail…). */
  images?: string[] | null;
  sizes: string[];
  /** Illustrative inventory count — mock data, not authoritative. */
  stock: number;
  /** Optional per-size stock counts, e.g. { S: 10, M: 4 }. */
  stockBySize?: Record<string, number> | null;
  isNew: boolean;
  colorway: Colorway;
};

/** URL-safe slug from a name, e.g. "AC Milan" → "ac-milan". */
export function toSlug(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** All photo URLs for a product: the gallery when present, else the primary. */
export function galleryImages(j: Pick<Jersey, "images" | "imageUrl">): string[] {
  if (j.images && j.images.length) return j.images.filter(Boolean);
  if (j.imageUrl) return [j.imageUrl];
  return [];
}

export type ProductStatus = "active" | "draft" | "archived";
export const PRODUCT_STATUSES: ProductStatus[] = ["active", "draft", "archived"];

/**
 * Homepage rails that a category can be pinned to (admin → Categories →
 * "Homepage section"). When a category is assigned to a rail, that rail shows
 * the products of the category instead of its automatic selection.
 */
export const HOME_SECTIONS = [
  { id: "modernClassics", label: "Modern Classics" },
  { id: "retro", label: "Best Sellers — Retro" },
  { id: "specials", label: "Specials" },
  { id: "windbreakers", label: "Windbreakers / Outerwear" },
] as const;
export type HomeSection = (typeof HOME_SECTIONS)[number]["id"];
export const HOME_SECTION_IDS: string[] = HOME_SECTIONS.map((s) => s.id);

/** Every category slug a product belongs to: its primary plus the extras, de-duped. */
export function productCategorySlugs(j: Pick<Jersey, "category" | "categories">): string[] {
  return [...new Set(([j.category, ...(j.categories ?? [])].map((s) => (s ?? "").trim()).filter(Boolean)))];
}

/** True when a product is a member of the given category slug (primary or extra). */
export function inCategory(j: Pick<Jersey, "category" | "categories">, slug: string): boolean {
  return productCategorySlugs(j).includes(slug);
}

/** Stock for one size: the per-size count when tracked, else the product total. */
export function sizeStock(j: Pick<Jersey, "stock" | "stockBySize">, size: string): number {
  if (j.stockBySize && typeof j.stockBySize[size] === "number") return j.stockBySize[size];
  return j.stock; // no per-size tracking → fall back to total
}

/** True when a size can be ordered (per-size tracking only blocks a zero size). */
export function sizeInStock(j: Pick<Jersey, "stock" | "stockBySize">, size: string): boolean {
  if (j.stockBySize && typeof j.stockBySize[size] === "number") return j.stockBySize[size] > 0;
  return true; // not tracked per size → don't block
}

export const SIZES = ["S", "M", "L", "XL", "2XL"];

/** Patch add-ons. Free (no invented charges). Labels come from the messages. */
export const PATCH_OPTIONS: { id: PatchId; priceEur: number }[] = [
  { id: "none", priceEur: 0 },
  { id: "local", priceEur: 0 },
  { id: "continental", priceEur: 0 },
];

/** Category filter pills shown above the catalogue. */
export const FILTERS: ("all" | CategoryId)[] = ["all", "club", "national", "retro"];

export const jerseys: Jersey[] = [
  // ---- Club (7) ----
  {
    id: "verde-home-2526", slug: "athletic-verde-home-2526", title: "Athletic Verde Home 25/26", team: "Athletic Verde",
    description: "The home shirt in Athletic Verde's core green and gold, with a ribbed crew collar and tonal side panels.",
    category: "club", kit: "home", season: "25/26", priceEur: 92, sizes: SIZES, stock: 48, isNew: true,
    colorway: { primary: "#15402b", secondary: "#e8c558", number: "9", numberColor: "#f6f5f1", pattern: "plain" },
  },
  {
    id: "nord-home-2526", slug: "nord-fc-home-2526", title: "Nord FC Home 25/26", team: "Nord FC",
    description: "Classic vertical stripes in navy and bone, finished with a button placket and woven back-neck tab.",
    category: "club", kit: "home", season: "25/26", priceEur: 90, sizes: SIZES, stock: 35, isNew: true,
    colorway: { primary: "#17233f", secondary: "#f6f5f1", number: "7", numberColor: "#f6f5f1", pattern: "stripes" },
  },
  {
    id: "serrano-away-2526", slug: "serrano-cf-away-2526", title: "Serrano CF Away 25/26", team: "Serrano CF",
    description: "A crimson away design with cream trim, a sharp V-neck and a subtle tonal crest.",
    category: "club", kit: "away", season: "25/26", priceEur: 92, sizes: SIZES, stock: 22, isNew: false,
    colorway: { primary: "#8f1d2a", secondary: "#efe9db", number: "10", numberColor: "#efe9db", pattern: "plain" },
  },
  {
    id: "olympia-home-2526", slug: "olympia-rovers-home-2526", title: "Olympia Rovers Home 25/26", team: "Olympia Rovers",
    description: "Split royal-and-white halves with contrast sleeves and a modern athletic cut.",
    category: "club", kit: "home", season: "25/26", priceEur: 88, sizes: SIZES, stock: 40, isNew: false,
    colorway: { primary: "#1b3a8f", secondary: "#f6f5f1", number: "4", numberColor: "#f6f5f1", pattern: "halves" },
  },
  {
    id: "lumen-third-2526", slug: "lumen-ac-third-2526", title: "Lumen AC Third 25/26", team: "Lumen AC",
    description: "A blackout third kit cut by a bold diagonal sash in signal orange.",
    category: "club", kit: "third", season: "25/26", priceEur: 95, sizes: SIZES, stock: 15, isNew: true,
    colorway: { primary: "#1c1c1c", secondary: "#e8641f", number: "11", numberColor: "#e8641f", pattern: "sash" },
  },
  {
    id: "boreal-home-2526", slug: "boreal-united-home-2526", title: "Boreal United Home 25/26", team: "Boreal United",
    description: "Sky-blue hoops over a deep navy base, with a ribbed collar and tonal cuffs.",
    category: "club", kit: "home", season: "25/26", priceEur: 90, sizes: SIZES, stock: 30, isNew: false,
    colorway: { primary: "#2f80c4", secondary: "#10203f", number: "8", numberColor: "#f6f5f1", pattern: "hoops" },
  },
  {
    id: "granite-away-2526", slug: "granite-city-away-2526", title: "Granite City Away 25/26", team: "Granite City",
    description: "An understated charcoal away shirt with silver detailing and a clean crew neck.",
    category: "club", kit: "away", season: "25/26", priceEur: 89, sizes: SIZES, stock: 18, isNew: false,
    colorway: { primary: "#30333a", secondary: "#c9ccd2", number: "5", numberColor: "#c9ccd2", pattern: "plain" },
  },

  // ---- National (5) ----
  {
    id: "veloria-home-2526", slug: "veloria-home-2526", title: "Veloria Home 25/26", team: "Veloria",
    description: "The national home shirt in bold red with a bone collar and tonal sleeve trims.",
    category: "national", kit: "home", season: "25/26", priceEur: 98, sizes: SIZES, stock: 50, isNew: true,
    colorway: { primary: "#c0392b", secondary: "#f6f5f1", number: "10", numberColor: "#f6f5f1", pattern: "plain" },
  },
  {
    id: "montara-home-2526", slug: "montara-home-2526", title: "Montara Home 25/26", team: "Montara",
    description: "A teal home jersey with crisp white accents and a streamlined athletic fit.",
    category: "national", kit: "home", season: "25/26", priceEur: 98, sizes: SIZES, stock: 44, isNew: false,
    colorway: { primary: "#0e6e63", secondary: "#f6f5f1", number: "7", numberColor: "#f6f5f1", pattern: "plain" },
  },
  {
    id: "avalon-away-2526", slug: "avalon-away-2526", title: "Avalon Away 25/26", team: "Avalon",
    description: "Pinstriped cream away shirt with navy trim and a heritage-inspired collar.",
    category: "national", kit: "away", season: "25/26", priceEur: 98, sizes: SIZES, stock: 26, isNew: false,
    colorway: { primary: "#f0ece1", secondary: "#17233f", number: "9", numberColor: "#17233f", pattern: "stripes" },
  },
  {
    id: "nortmark-home-2526", slug: "nortmark-home-2526", title: "Nortmark Home 25/26", team: "Nortmark",
    description: "Deep navy with gold detailing and a tonal badge for a refined national look.",
    category: "national", kit: "home", season: "25/26", priceEur: 100, sizes: SIZES, stock: 33, isNew: false,
    colorway: { primary: "#17233f", secondary: "#e8c558", number: "6", numberColor: "#e8c558", pattern: "plain" },
  },
  {
    id: "serravia-away-2526", slug: "serravia-away-2526", title: "Serravia Away 25/26", team: "Serravia",
    description: "A clean white away jersey broken by a single green chest band and tonal cuffs.",
    category: "national", kit: "away", season: "25/26", priceEur: 98, sizes: SIZES, stock: 20, isNew: true,
    colorway: { primary: "#f3f1ea", secondary: "#1f7a46", number: "8", numberColor: "#1f7a46", pattern: "hoops" },
  },

  // ---- Retro (5) ----
  {
    id: "serrano-94", slug: "serrano-94-retro", title: "Serrano '94 Retro", team: "Serrano '94",
    description: "A faithful reissue of the '94 classic: mustard hoops over green, with a vintage collar.",
    category: "retro", kit: "retro", season: "1994", priceEur: 85, sizes: SIZES, stock: 12, isNew: false,
    colorway: { primary: "#d8a52a", secondary: "#1f5130", number: "9", numberColor: "#1f5130", pattern: "hoops" },
  },
  {
    id: "nord-88", slug: "nord-88-retro", title: "Nord '88 Retro", team: "Nord '88",
    description: "The cult '88 away shirt in maroon with a sky-blue trim and period-correct cut.",
    category: "retro", kit: "retro", season: "1988", priceEur: 85, sizes: SIZES, stock: 10, isNew: true,
    colorway: { primary: "#5e1f2a", secondary: "#7fb0d6", number: "6", numberColor: "#7fb0d6", pattern: "plain" },
  },
  {
    id: "olympia-82", slug: "olympia-82-retro", title: "Olympia '82 Retro", team: "Olympia '82",
    description: "An '82 throwback in royal blue with a gold diagonal sash and ribbed collar.",
    category: "retro", kit: "retro", season: "1982", priceEur: 88, sizes: SIZES, stock: 8, isNew: false,
    colorway: { primary: "#1b3a8f", secondary: "#e8c558", number: "11", numberColor: "#e8c558", pattern: "sash" },
  },
  {
    id: "veloria-98", slug: "veloria-98-retro", title: "Veloria '98 Retro", team: "Veloria '98",
    description: "The '98 national home shirt reissued in classic red with a bone winged collar.",
    category: "retro", kit: "retro", season: "1998", priceEur: 86, sizes: SIZES, stock: 14, isNew: false,
    colorway: { primary: "#c0392b", secondary: "#efe9db", number: "10", numberColor: "#efe9db", pattern: "plain" },
  },
  {
    id: "boreal-90", slug: "boreal-90-retro", title: "Boreal '90 Retro", team: "Boreal '90",
    description: "A 1990 favourite: sky-blue with navy hoops and a boxy vintage silhouette.",
    category: "retro", kit: "retro", season: "1990", priceEur: 85, sizes: SIZES, stock: 9, isNew: false,
    colorway: { primary: "#2f80c4", secondary: "#10203f", number: "8", numberColor: "#f6f5f1", pattern: "hoops" },
  },
];

export const CATEGORIES: { id: CategoryId; slug: string; colorway: Colorway }[] = [
  { id: "club", slug: "clubs", colorway: { primary: "#1b3a8f", secondary: "#f6f5f1", number: "7", numberColor: "#f6f5f1", pattern: "stripes" } },
  { id: "national", slug: "national-teams", colorway: { primary: "#c0392b", secondary: "#f6f5f1", number: "10", numberColor: "#f6f5f1", pattern: "plain" } },
  { id: "retro", slug: "retro", colorway: { primary: "#d8a52a", secondary: "#1f5130", number: "9", numberColor: "#1f5130", pattern: "hoops" } },
];

export const featuredTeams: {
  id: string; name: string; type: "club" | "national"; initials: string; colors: { bg: string; fg: string };
}[] = [
  { id: "verde", name: "Athletic Verde", type: "club", initials: "AV", colors: { bg: "#15402b", fg: "#e8c558" } },
  { id: "nord", name: "Nord FC", type: "club", initials: "NF", colors: { bg: "#17233f", fg: "#f6f5f1" } },
  { id: "serrano", name: "Serrano CF", type: "club", initials: "SC", colors: { bg: "#8f1d2a", fg: "#efe9db" } },
  { id: "olympia", name: "Olympia Rovers", type: "club", initials: "OR", colors: { bg: "#1b3a8f", fg: "#f6f5f1" } },
  { id: "veloria", name: "Veloria", type: "national", initials: "VE", colors: { bg: "#c0392b", fg: "#f6f5f1" } },
  { id: "montara", name: "Montara", type: "national", initials: "MO", colors: { bg: "#0e6e63", fg: "#f6f5f1" } },
  { id: "avalon", name: "Avalon", type: "national", initials: "AL", colors: { bg: "#17233f", fg: "#f6f5f1" } },
  { id: "boreal", name: "Boreal United", type: "club", initials: "BU", colors: { bg: "#2f80c4", fg: "#10203f" } },
];

export const CAT_SLUG: Record<CategoryId, string> = {
  club: "clubs",
  national: "national-teams",
  retro: "retro",
};

export function formatPrice(priceEur: number): string {
  return `€${priceEur.toFixed(0)}`;
}

/** True when a valid sale price is set below the regular price. */
export function isOnSale(j: Pick<Jersey, "priceEur" | "salePriceEur">): boolean {
  return typeof j.salePriceEur === "number" && j.salePriceEur > 0 && j.salePriceEur < j.priceEur;
}

/** The price actually charged: the sale price when on sale, else the regular price. */
export function effectivePrice(j: Pick<Jersey, "priceEur" | "salePriceEur">): number {
  return isOnSale(j) ? (j.salePriceEur as number) : j.priceEur;
}

/** Percentage off, rounded (0 when not on sale). */
export function salePercent(j: Pick<Jersey, "priceEur" | "salePriceEur">): number {
  if (!isOnSale(j)) return 0;
  return Math.round((1 - (j.salePriceEur as number) / j.priceEur) * 100);
}

/** Flat surcharge (EUR) for adding a printed name and/or number to a shirt. */
export const PERSONALIZATION_EUR = 3;
export const SHIRT_NAME_MAX = 12;

/** Normalise a shirt name to printable uppercase characters. */
export function sanitizeShirtName(s: string): string {
  return s
    .toUpperCase()
    .replace(/[^A-Z0-9 .'-]/g, "")
    .replace(/\s+/g, " ")
    .trimStart()
    .slice(0, SHIRT_NAME_MAX);
}

/** Normalise a shirt number to 0–99 (max two digits). */
export function sanitizeShirtNumber(s: string): string {
  return s.replace(/[^0-9]/g, "").slice(0, 2);
}

export type Personalization = { name?: string | null; number?: string | null };

/** True when a name or number has been entered. */
export function isPersonalized(p?: Personalization | null): boolean {
  return !!(p && ((p.name && p.name.trim()) || (p.number && p.number.trim())));
}

/** Surcharge for a given personalization (0 or PERSONALIZATION_EUR). */
export function personalizationEur(p?: Personalization | null): number {
  return isPersonalized(p) ? PERSONALIZATION_EUR : 0;
}

export function getJersey(slug: string): Jersey | undefined {
  return jerseys.find((j) => j.slug === slug);
}

/** Related jerseys: same category first, then same kit, excluding the source. */
export function relatedJerseys(source: Jersey, count = 4): Jersey[] {
  const pool = jerseys.filter((j) => j.id !== source.id);
  const sameCat = pool.filter((j) => j.category === source.category);
  const rest = pool.filter((j) => j.category !== source.category);
  return [...sameCat, ...rest].slice(0, count);
}

export function jerseysForSlug(slug: string): Jersey[] {
  switch (slug) {
    case "new-arrivals":
      return jerseys.filter((j) => j.isNew);
    case "jerseys":
      return jerseys;
    case "clubs":
      return jerseys.filter((j) => j.category === "club");
    case "national-teams":
      return jerseys.filter((j) => j.category === "national");
    case "retro":
      return jerseys.filter((j) => j.category === "retro");
    default:
      return [];
  }
}

export const LISTING_SLUGS = [
  "new-arrivals",
  "jerseys",
  "clubs",
  "national-teams",
  "retro",
] as const;
