import "server-only";
import { prisma } from "./prisma";
import { getActiveProducts } from "./products";
import { getHomeSectionCategories } from "./categories";
import { collectionOf } from "./collections";
import { clubRank, nationRank, isCountry } from "./taxonomy";
import { toSlug, inCategory, type Jersey } from "@/data/catalog";

/** Units sold per product id, from real order items. */
async function salesByProduct(): Promise<Map<string, number>> {
  try {
    const rows = await prisma.orderItem.groupBy({ by: ["productId"], _sum: { quantity: true } });
    const map = new Map<string, number>();
    for (const r of rows) if (r.productId) map.set(r.productId, r._sum.quantity ?? 0);
    return map;
  } catch {
    return new Map();
  }
}

export type TeamCard = { name: string; slug: string; count: number; sample: Jersey };

export type HomeData = {
  bestSellers: Jersey[];
  featured: { classic: Jersey[]; retro: Jersey[]; national: Jersey[]; windbreakers: Jersey[] };
  modernClassics: Jersey[];
  featuredClubs: TeamCard[];
  nations: TeamCard[];
  retro: Jersey[];
  specials: Jersey[];
  windbreakers: Jersey[];
};

function year(title: string): number {
  const m = title.match(/\b(19|20)\d{2}\b/);
  return m ? Number(m[0]) : 0;
}

/** Start year from a `season` string ("25/26" → 2025, "98/99" → 1998, "2023/24" → 2023). */
function seasonStartYear(season: string | null | undefined): number {
  const m = (season ?? "").match(/\d{2,4}/);
  if (!m) return 0;
  const raw = m[0];
  let n = Number(raw);
  if (raw.length <= 2) n = n <= 40 ? 2000 + n : 1900 + n;
  return n;
}
/** A product's year: from its season field, else from the title. */
function prodYear(p: Jersey): number {
  return seasonStartYear(p.season) || year(p.title);
}

export async function getHomeData(): Promise<HomeData> {
  const [all, sales, homeCats] = await Promise.all([
    getActiveProducts(),
    salesByProduct(),
    getHomeSectionCategories(),
  ]);
  const sold = (p: Jersey) => sales.get(p.id) ?? 0;

  // Products the admin pinned to a homepage rail (any category mapped to it),
  // most-sold first then most recent. Empty when nothing is pinned → the rail
  // keeps its automatic selection below.
  const pinned = (section: string): Jersey[] => {
    const slugs = homeCats[section];
    if (!slugs || slugs.length === 0) return [];
    return all
      .filter((p) => slugs.some((s) => inCategory(p, s)))
      .sort((a, b) => sold(b) - sold(a) || year(b.title) - year(a.title));
  };

  // "Best sellers": admin picks a category if any, else real units sold first.
  // With too little sales data to be meaningful, pad with new / recent products
  // so the lead rail is never empty (owner can always curate it explicitly).
  const withSales = all
    .filter((p) => sold(p) > 0)
    .sort((a, b) => sold(b) - sold(a) || year(b.title) - year(a.title));
  const bestSellers = pinned("bestSellers").length
    ? pinned("bestSellers").slice(0, 12)
    : withSales.length >= 4
      ? withSales.slice(0, 8)
      : [
          ...withSales,
          ...all
            .filter((p) => sold(p) === 0)
            .sort((a, b) => Number(b.isNew) - Number(a.isNew) || year(b.title) - year(a.title)),
        ].slice(0, 8);

  const retroAll = all.filter((p) => p.category === "retro");

  // "Featured now" tabs — up to 8 per tab, most-sold then most recent.
  // Classic = 2022→now, Retro = 2023 and earlier (both clubs and nations).
  // Nations = only national-team shirts.
  const top8 = (arr: Jersey[]): Jersey[] =>
    [...arr].sort((a, b) => sold(b) - sold(a) || year(b.title) - year(a.title)).slice(0, 8);
  const isNat = (p: Jersey) => isCountry(collectionOf(p));
  const featured = {
    classic: top8(all.filter((p) => prodYear(p) >= 2022)),
    retro: top8(all.filter((p) => prodYear(p) > 0 && prodYear(p) <= 2023)),
    national: top8(all.filter(isNat)),
    windbreakers: top8(all.filter((p) => /jacket|windbreak|track ?top|tracksuit|hoodie|anorak|coat|outerwear/i.test(p.title))),
  };

  // "Modern classics": admin picks if any, else retro pieces from 2000 on.
  const modernClassics = pinned("modernClassics").length
    ? pinned("modernClassics").slice(0, 12)
    : retroAll
        .filter((p) => year(p.title) >= 2000)
        .sort((a, b) => year(b.title) - year(a.title))
        .slice(0, 8);

  // Best-selling retro: admin picks if any, else real units sold first, then
  // club/nation fame, then recency.
  const retro = pinned("retro").length
    ? pinned("retro").slice(0, 24)
    : [...retroAll]
        .sort(
          (a, b) =>
            sold(b) - sold(a) ||
            clubRank(collectionOf(a)) - clubRank(collectionOf(b)) ||
            year(b.title) - year(a.title),
        )
        .slice(0, 24);

  const specials = pinned("specials").length
    ? pinned("specials").slice(0, 12)
    : all.filter((p) => /\bspecial\b/i.test(p.title)).slice(0, 8);
  const windbreakers = pinned("windbreakers").length
    ? pinned("windbreakers").slice(0, 12)
    : all
        .filter((p) => /\b(jacket|windbreak\w*|sweatshirt|track ?top|tracksuit|hoodie)\b/i.test(p.title))
        .slice(0, 8);

  // Group every active product by its collection, splitting clubs vs nations by
  // whether the collection name is a country. Keeps a count and a cover sample.
  const clubs = new Map<string, TeamCard>();
  const nationsMap = new Map<string, TeamCard>();
  for (const p of all) {
    const name = collectionOf(p);
    if (!name) continue;
    const slug = toSlug(name);
    const map = isCountry(name) ? nationsMap : clubs;
    const cur = map.get(slug);
    if (cur) cur.count++;
    else map.set(slug, { name, slug, count: 1, sample: p });
  }

  // Featured clubs: most iconic worldwide (fame order) that exist, with a photo.
  const featuredClubs = [...clubs.values()]
    .sort((a, b) => clubRank(a.name) - clubRank(b.name) || b.count - a.count)
    .slice(0, 8);

  // Nations: the six with the most jerseys.
  const nations = [...nationsMap.values()]
    .sort((a, b) => b.count - a.count || nationRank(a.name) - nationRank(b.name))
    .slice(0, 6);

  return { bestSellers, featured, modernClassics, featuredClubs, nations, retro, specials, windbreakers };
}
