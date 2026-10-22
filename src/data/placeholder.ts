/**
 * Static placeholder content for Phase 1. All names are invented; no real
 * clubs, nations, federations, sponsors or brands. There is deliberately no
 * data model, DB or cart logic here yet — just typed literals the homepage
 * renders. Human-readable labels that differ per locale are pulled from the
 * translation files via their keys; these records only hold stable,
 * non-translated data (ids, slugs, prices).
 */

export type Collection = {
  /** Stable id; matches a key under `collections.items` in the messages. */
  id: string;
  /** URL slug under the current locale, e.g. `/retro`. */
  slug: string;
};

export type Product = {
  id: string;
  /** Invented product name (brand copy, shown as-is in every locale). */
  name: string;
  slug: string;
  /** Collection id this product belongs to. */
  collection: string;
  /** Base price in EUR. Currency conversion is out of scope for Phase 1. */
  priceEur: number;
  /** Key under `badges` in the messages, or null for no badge. */
  badge: "new" | "sale" | "hot" | null;
};

export type Review = {
  id: string;
  /** Invented customer handle. */
  author: string;
  /** Key under `reviews.items` in the messages for the quote + location. */
  key: string;
  rating: number;
};

/** The six storefront collections, matching the primary navigation. */
export const collections: Collection[] = [
  { id: "drops", slug: "drops" },
  { id: "retro", slug: "retro" },
  { id: "nations", slug: "nations" },
  { id: "jackets", slug: "jackets" },
  { id: "essentials", slug: "essentials" },
  { id: "sale", slug: "sale" },
];

/** Best-sellers row. Invented names only. */
export const bestSellers: Product[] = [
  {
    id: "venom-home-98",
    name: "Venom '98 Match Jersey",
    slug: "venom-98-match-jersey",
    collection: "retro",
    priceEur: 72,
    badge: "hot",
  },
  {
    id: "terrace-shell",
    name: "Terrace Shell Jacket",
    slug: "terrace-shell-jacket",
    collection: "jackets",
    priceEur: 129,
    badge: "new",
  },
  {
    id: "keepers-cut",
    name: "Keeper's Cut Goalie Top",
    slug: "keepers-cut-goalie-top",
    collection: "drops",
    priceEur: 68,
    badge: null,
  },
  {
    id: "away-days-hoodie",
    name: "Away Days Heavy Hoodie",
    slug: "away-days-heavy-hoodie",
    collection: "essentials",
    priceEur: 85,
    badge: null,
  },
  {
    id: "golden-era-tee",
    name: "Golden Era Training Tee",
    slug: "golden-era-training-tee",
    collection: "retro",
    priceEur: 39,
    badge: "sale",
  },
  {
    id: "serpent-scarf",
    name: "Serpent Terrace Scarf",
    slug: "serpent-terrace-scarf",
    collection: "essentials",
    priceEur: 29,
    badge: null,
  },
  {
    id: "fifth-stand-crew",
    name: "Fifth Stand Crewneck",
    slug: "fifth-stand-crewneck",
    collection: "drops",
    priceEur: 79,
    badge: "new",
  },
  {
    id: "midnight-kit",
    name: "Midnight Nations Kit",
    slug: "midnight-nations-kit",
    collection: "nations",
    priceEur: 74,
    badge: null,
  },
];

/** Three placeholder customer reviews. */
export const reviews: Review[] = [
  { id: "r1", author: "@marco_v", key: "one", rating: 5 },
  { id: "r2", author: "@lena.k", key: "two", rating: 5 },
  { id: "r3", author: "@onthe_terrace", key: "three", rating: 4 },
];

/** Format a base-currency (EUR) price. No conversion in Phase 1. */
export function formatPrice(priceEur: number): string {
  return `€${priceEur.toFixed(0)}`;
}
