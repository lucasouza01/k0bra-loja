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
  { id: "bestSellers", label: "Best Sellers" },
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

/** Outerwear title words (EN + PT/ES/FR) — jackets, windbreakers, sweatshirts, hoodies… */
const OUTERWEAR_RE =
  /\b(jackets?|windbreak\w*|wind ?runner|sweat ?shirts?|sweaters?|sweats?|hoodies?|hoody|track ?tops?|track ?jackets?|tracksuits?|anoraks?|coats?|outerwear|jumpers?|pullovers?|fleeces?|(half|quarter)[ -]?zip|casacos?|corta[ -]?ventos?|camisolas? de treino|chaquetas?|sudaderas?|cortavientos|vestes?|blousons?|coupe[ -]?vent|survêtements?)\b/i;

/**
 * Jackets / windbreakers / sweatshirts — anything in the "windbreakers" category
 * or with an outerwear word in the title. These live only in the Windbreakers
 * tab/listing, never among the shirts.
 */
export function isOuterwear(j: Pick<Jersey, "title" | "category" | "categories">): boolean {
  return inCategory(j, "windbreakers") || OUTERWEAR_RE.test(j.title);
}

// ---- Promo / discount codes ----

export type PromoType = "percentage" | "flat";
/** A validated promo rule (client-safe; the authoritative check is server-side). */
export type PromoRule = {
  code: string;
  type: PromoType;
  value: number;
  minSubtotalEur?: number | null;
  freeShipping?: boolean | null;
  /** Minimum items (total quantity) in the bag for the code's benefits to apply. */
  minItems?: number | null;
};

/** Does the code's condition hold for this bag (min subtotal + min items)? */
export function promoConditionsMet(rule: PromoRule | null | undefined, subtotalEur: number, itemCount: number): boolean {
  if (!rule) return false;
  if (rule.minSubtotalEur && subtotalEur < rule.minSubtotalEur) return false;
  if (rule.minItems && itemCount < rule.minItems) return false;
  return true;
}

/** Free shipping from a code — only when its conditions are met. */
export function promoFreeShipping(rule: PromoRule | null | undefined, subtotalEur: number, itemCount: number): boolean {
  return !!rule?.freeShipping && promoConditionsMet(rule, subtotalEur, itemCount);
}

/** Shipping fees in CENTS (products are whole euros; shipping can carry cents).
 *  Free automatically over FREE_SHIPPING_OVER euros. The stored Order.shippingEur
 *  column holds this cents value. */
export const SHIPPING_CENTS = { standard: 490, express: 790 } as const;
export const FREE_SHIPPING_OVER = 90;
export type DeliveryMethod = keyof typeof SHIPPING_CENTS;

/** Shipping charged (in cents) for a delivery method — 0 when over the free
 *  threshold or a free-shipping coupon applies. `merchandiseSubtotal` is euros. */
export function shippingCentsFor(method: string, merchandiseSubtotal: number, freeShippingCoupon = false): number {
  if (freeShippingCoupon || merchandiseSubtotal >= FREE_SHIPPING_OVER) return 0;
  const m: DeliveryMethod = method === "express" ? "express" : "standard";
  return SHIPPING_CENTS[m];
}

/** Authoritative order total in euros = (subtotal − discount, ≥0) + shipping.
 *  `shippingEur` here is the stored cents value, so it is divided by 100. */
export function orderTotalEur(o: { subtotalEur: number; discountEur: number; shippingEur?: number | null }): number {
  return Math.max(0, o.subtotalEur - o.discountEur) + (o.shippingEur ?? 0) / 100;
}

/** Format a cents amount as euros (e.g. 490 → "€4,90"). */
export function formatCents(cents: number): string {
  return formatPrice(cents / 100);
}

/**
 * Euro amount a promo takes off a given subtotal. Percentage → value% of the
 * subtotal; flat → value euros. Always clamped to [0, subtotal] so the total
 * can never go negative. Used on both the client (live display) and the server
 * (authoritative re-validation at checkout).
 */
export function discountAmountEur(rule: PromoRule | null | undefined, subtotalEur: number, itemCount?: number): number {
  if (!rule || subtotalEur <= 0) return 0;
  // Minimum-purchase gate: below the threshold the code yields no discount.
  if (rule.minSubtotalEur && subtotalEur < rule.minSubtotalEur) return 0;
  if (rule.minItems && itemCount != null && itemCount < rule.minItems) return 0;
  const raw = rule.type === "percentage" ? Math.round((subtotalEur * rule.value) / 100) : rule.value;
  return Math.max(0, Math.min(raw, subtotalEur));
}

// ---- Automatic "3 for €120" bundle (owner, Dec 2026) ----
// No code needed: every full group of 3 units in the bag costs €120. Base unit
// prices only (the +€3 personalisation stays on top). On/off in Admin →
// Storefront (Setting `bundle3for120`, on unless "off"). Never stacks with a
// code: the larger discount wins (a tie keeps the code — affiliates' 20%).

export const BUNDLE = { size: 3, priceEur: 120, code: "3X120" } as const;

/** Is the bundle on for this Setting value? (absent → on) */
export function bundleOn(setting: string | null | undefined): boolean {
  return setting !== "off";
}

/** Euros off for full groups of BUNDLE.size units. Dearest units are grouped
 *  first; a group already ≤ €120 gives nothing. `unitPrices` = one entry per unit. */
export function bundleDiscountEur(unitPrices: number[]): number {
  const p = [...unitPrices].sort((a, b) => b - a);
  let off = 0;
  for (let i = 0; i + BUNDLE.size <= p.length; i += BUNDLE.size) {
    const group = p.slice(i, i + BUNDLE.size).reduce((s, x) => s + x, 0);
    off += Math.max(0, group - BUNDLE.priceEur);
  }
  return off;
}

/** Units still missing to complete the next group of 3 (0 = all groups full). */
export function bundleMissing(itemCount: number): number {
  const r = itemCount % BUNDLE.size;
  return r === 0 ? 0 : BUNDLE.size - r;
}

/** One promo at a time: the larger of the code and the bundle (tie → code). */
export function bestDeal(
  rule: PromoRule | null | undefined,
  subtotalEur: number,
  itemCount: number,
  bundleEur: number,
): { discountEur: number; source: "code" | "bundle" | null } {
  const code = discountAmountEur(rule, subtotalEur, itemCount);
  if (bundleEur > code) return { discountEur: Math.min(bundleEur, subtotalEur), source: "bundle" };
  return { discountEur: code, source: code > 0 ? "code" : null };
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
  // Whole euros stay clean (€45); amounts with cents show two decimals (€4,90).
  return Number.isInteger(priceEur) ? `€${priceEur}` : `€${priceEur.toFixed(2).replace(".", ",")}`;
}

/** True when a valid sale price is set below the regular price. */
/** The year a kit is from. Reads the `season` field first ("25/26" → 2025,
 *  "98/99" → 1998, "2023/24" → 2023), falling back to a 4-digit year in the
 *  title. Returns 0 when no year can be found (e.g. "Special"). */
export function seasonStartYear(season: string | null | undefined): number {
  const m = (season ?? "").match(/\d{2,4}/);
  if (!m) return 0;
  const raw = m[0];
  let n = Number(raw);
  if (raw.length <= 2) n = n <= 40 ? 2000 + n : 1900 + n; // "25"→2025, "98"→1998
  return n;
}
/** The season start year written in a product title ("France 2006 Jacket" →
 *  2006, "Portugal 2010/2011 Jacket" → 2010, "Napoli 87/88" → 1987), else 0. */
function titleYear(title: string): number {
  const four = title.match(/\b(19|20)\d{2}\b/);
  if (four) return Number(four[0]);
  const pair = title.match(/\b(\d{2})\/(\d{2})\b/);
  return pair ? seasonStartYear(pair[1]) : 0;
}

/** A kit's season start year. The year in the TITLE wins — it's what the
 *  customer sees, and imported `season` fields can be wrong (some jackets were
 *  imported as "25/26" while titled "2010/2011") — else the season field. */
export function jerseyYear(j: Pick<Jersey, "season" | "title">): number {
  return titleYear(j.title) || seasonStartYear(j.season);
}

/** The cut-off: kits from BEFORE this year count as retro. */
export const RETRO_BEFORE_YEAR = 2022;

/** A kit is retro when it is explicitly tagged retro, or its year predates the
 *  cut-off (everything before 2022). Year-less kits are not auto-retro. */
export function isRetro(j: Pick<Jersey, "season" | "title" | "category">): boolean {
  if (j.category === "retro") return true;
  const y = jerseyYear(j);
  return y > 0 && y < RETRO_BEFORE_YEAR;
}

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


export const LISTING_SLUGS = [
  "jerseys",
  "windbreakers",
  "clubs",
  "national-teams",
  "retro",
  "nations",
  "specials",
] as const;
