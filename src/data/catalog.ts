/**
 * Static mock catalogue for the visual storefront. Everything here is invented:
 * no real clubs, national teams, crests, federations, sponsors or brands, and
 * no claims about licensing, authenticity, stock or performance. Human-readable
 * labels that are translated (categories, kit names, section copy) live in the
 * message files; this module holds stable, non-translated data (ids, slugs,
 * prices, colourways). Team/jersey names are brand copy, shown as-is.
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
export type CategoryId = "club" | "national" | "retro" | "training";

export type Jersey = {
  id: string;
  /** Invented team or nation (brand copy). */
  team: string;
  slug: string;
  category: CategoryId;
  kit: Kit;
  priceEur: number;
  sizes: string[];
  isNew: boolean;
  colorway: Colorway;
};

const SIZES = ["S", "M", "L", "XL"];

export const jerseys: Jersey[] = [
  {
    id: "verde-home",
    team: "Athletic Verde",
    slug: "athletic-verde-home",
    category: "club",
    kit: "home",
    priceEur: 92,
    sizes: SIZES,
    isNew: true,
    colorway: { primary: "#15402b", secondary: "#e8c558", number: "9", numberColor: "#f6f5f1", pattern: "plain" },
  },
  {
    id: "nord-home",
    team: "Nord FC",
    slug: "nord-fc-home",
    category: "club",
    kit: "home",
    priceEur: 90,
    sizes: SIZES,
    isNew: true,
    colorway: { primary: "#17233f", secondary: "#f6f5f1", number: "7", numberColor: "#f6f5f1", pattern: "stripes" },
  },
  {
    id: "serrano-away",
    team: "Serrano CF",
    slug: "serrano-cf-away",
    category: "club",
    kit: "away",
    priceEur: 92,
    sizes: SIZES,
    isNew: false,
    colorway: { primary: "#8f1d2a", secondary: "#efe9db", number: "10", numberColor: "#efe9db", pattern: "plain" },
  },
  {
    id: "olympia-home",
    team: "Olympia Rovers",
    slug: "olympia-rovers-home",
    category: "club",
    kit: "home",
    priceEur: 88,
    sizes: SIZES,
    isNew: false,
    colorway: { primary: "#1b3a8f", secondary: "#f6f5f1", number: "4", numberColor: "#f6f5f1", pattern: "halves" },
  },
  {
    id: "lumen-third",
    team: "Lumen AC",
    slug: "lumen-ac-third",
    category: "club",
    kit: "third",
    priceEur: 95,
    sizes: SIZES,
    isNew: true,
    colorway: { primary: "#1c1c1c", secondary: "#e8641f", number: "11", numberColor: "#e8641f", pattern: "sash" },
  },
  {
    id: "boreal-home",
    team: "Boreal United",
    slug: "boreal-united-home",
    category: "club",
    kit: "home",
    priceEur: 90,
    sizes: SIZES,
    isNew: false,
    colorway: { primary: "#2f80c4", secondary: "#10203f", number: "8", numberColor: "#f6f5f1", pattern: "hoops" },
  },
  {
    id: "veloria-home",
    team: "Veloria",
    slug: "veloria-home",
    category: "national",
    kit: "home",
    priceEur: 98,
    sizes: SIZES,
    isNew: true,
    colorway: { primary: "#c0392b", secondary: "#f6f5f1", number: "10", numberColor: "#f6f5f1", pattern: "plain" },
  },
  {
    id: "montara-home",
    team: "Montara",
    slug: "montara-home",
    category: "national",
    kit: "home",
    priceEur: 98,
    sizes: SIZES,
    isNew: false,
    colorway: { primary: "#0e6e63", secondary: "#f6f5f1", number: "7", numberColor: "#f6f5f1", pattern: "plain" },
  },
  {
    id: "avalon-away",
    team: "Avalon",
    slug: "avalon-away",
    category: "national",
    kit: "away",
    priceEur: 98,
    sizes: SIZES,
    isNew: false,
    colorway: { primary: "#f0ece1", secondary: "#17233f", number: "9", numberColor: "#17233f", pattern: "stripes" },
  },
  {
    id: "serrano-94",
    team: "Serrano '94",
    slug: "serrano-94-retro",
    category: "retro",
    kit: "retro",
    priceEur: 85,
    sizes: SIZES,
    isNew: false,
    colorway: { primary: "#d8a52a", secondary: "#1f5130", number: "9", numberColor: "#1f5130", pattern: "hoops" },
  },
  {
    id: "nord-88",
    team: "Nord '88",
    slug: "nord-88-retro",
    category: "retro",
    kit: "retro",
    priceEur: 85,
    sizes: SIZES,
    isNew: true,
    colorway: { primary: "#5e1f2a", secondary: "#7fb0d6", number: "6", numberColor: "#7fb0d6", pattern: "plain" },
  },
  {
    id: "olympia-82",
    team: "Olympia '82",
    slug: "olympia-82-retro",
    category: "retro",
    kit: "retro",
    priceEur: 85,
    sizes: SIZES,
    isNew: false,
    colorway: { primary: "#1b3a8f", secondary: "#e8c558", number: "11", numberColor: "#e8c558", pattern: "sash" },
  },
  {
    id: "training-core",
    team: "K0bra Core",
    slug: "kobra-core-training",
    category: "training",
    kit: "home",
    priceEur: 64,
    sizes: SIZES,
    isNew: true,
    colorway: { primary: "#2a2d33", secondary: "#c6e84f", number: "01", numberColor: "#c6e84f", pattern: "plain" },
  },
  {
    id: "training-strike",
    team: "K0bra Strike",
    slug: "kobra-strike-training",
    category: "training",
    kit: "home",
    priceEur: 68,
    sizes: SIZES,
    isNew: false,
    colorway: { primary: "#3a3f45", secondary: "#f6f5f1", number: "02", numberColor: "#f6f5f1", pattern: "plain" },
  },
];

export const CATEGORIES: { id: CategoryId; slug: string; colorway: Colorway }[] = [
  { id: "club", slug: "clubs", colorway: { primary: "#1b3a8f", secondary: "#f6f5f1", number: "7", numberColor: "#f6f5f1", pattern: "stripes" } },
  { id: "national", slug: "national-teams", colorway: { primary: "#c0392b", secondary: "#f6f5f1", number: "10", numberColor: "#f6f5f1", pattern: "plain" } },
  { id: "retro", slug: "retro", colorway: { primary: "#d8a52a", secondary: "#1f5130", number: "9", numberColor: "#1f5130", pattern: "hoops" } },
  { id: "training", slug: "training", colorway: { primary: "#2a2d33", secondary: "#c6e84f", number: "01", numberColor: "#c6e84f", pattern: "plain" } },
];

/** Discovery section: browse by team / nation (original monogram crests). */
export const featuredTeams: {
  id: string;
  name: string;
  type: "club" | "national";
  initials: string;
  colors: { bg: string; fg: string };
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

export function formatPrice(priceEur: number): string {
  return `€${priceEur.toFixed(0)}`;
}

/** Map a listing slug to the jerseys it shows. */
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
    case "training":
      return jerseys.filter((j) => j.category === "training");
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
  "training",
] as const;
