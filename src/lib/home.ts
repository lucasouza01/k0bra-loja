import "server-only";
import { prisma } from "./prisma";
import { getActiveProducts } from "./products";
import { getHomeSectionCategories } from "./categories";
import { collectionOf } from "./collections";
import { clubRank, nationRank, isCountry } from "./taxonomy";
import { toSlug, inCategory, isRetro, isOuterwear, jerseyYear, type Jersey } from "@/data/catalog";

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
const prodYear = (p: Jersey): number => jerseyYear(p);

/**
 * Legendary shirts, most famous first: [team (lowercase collection), season
 * start year]. Drives the order of the homepage "Featured now" tabs; a kit not
 * in the catalogue is simply skipped.
 */
const ICONIC_KITS: [string, number][] = [
  ["brazil", 2002], // 2002 World Cup — Ronaldo
  ["argentina", 1986], // 1986 World Cup — Maradona
  ["manchester united", 1998], // 1999 treble
  ["ac milan", 2006], // 2007 Champions League — Kaká
  ["barcelona", 2008], // 2009 sextuple
  ["real madrid", 2001], // 2002 Champions League — Zidane volley
  ["france", 1998], // 1998 World Cup — Zidane
  ["italy", 2006], // 2006 World Cup
  ["netherlands", 1988], // Euro 88 — Van Basten
  ["napoli", 1987], // Maradona's Napoli
  ["inter milan", 2009], // 2010 treble
  ["juventus", 1997], // Del Piero / Zidane
  ["arsenal", 2005], // Highbury farewell — Henry
  ["liverpool", 2004], // Istanbul 2005
  ["portugal", 2004], // Euro 2004 — Figo / young Ronaldo
  ["germany", 1988], // Italia 90 champions
  ["spain", 2010], // 2010 World Cup
  ["chelsea", 2011], // 2012 Champions League
  ["bayern munich", 2000], // 2001 Champions League
  ["ajax", 1994], // 1995 Champions League
  ["england", 1996], // Euro 96
  ["nigeria", 1996], // 1996 Olympic gold
  ["japan", 1998], // first World Cup, 1998
  ["mexico", 1998], // France 98
  ["usa", 1994], // USA 94
  ["dortmund", 1997],
  ["psg", 1994],
  ["manchester city", 2013],
];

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

  // "Featured now" tabs — 8 per tab, the most FAMOUS first, one per team:
  // 1) legendary kits (ICONIC_KITS, in order), 2) club / nation fame,
  // 3) real units sold, 4) most recent. Goalkeeper kits go after outfield ones.
  // Classic = 2022→now, Retro = before 2022, Nations = national-team shirts.
  // Jackets / sweatshirts appear ONLY in the Windbreakers tab.
  const isNat = (p: Jersey) => isCountry(collectionOf(p));
  const team = (p: Jersey) => collectionOf(p).toLowerCase().trim();
  const iconic = (p: Jersey): number => {
    const y = prodYear(p);
    const i = ICONIC_KITS.findIndex(([n, yr]) => n === team(p) && yr === y);
    return i < 0 ? 999 : i;
  };
  const fame = (p: Jersey): number => (isNat(p) ? nationRank(collectionOf(p)) : clubRank(collectionOf(p)));
  const isGk = (p: Jersey) => /goal ?keeper|\bgk\b/i.test(p.title);
  const byFame = (a: Jersey, b: Jersey) =>
    iconic(a) - iconic(b) ||
    Number(isGk(a)) - Number(isGk(b)) ||
    fame(a) - fame(b) ||
    sold(b) - sold(a) ||
    prodYear(b) - prodYear(a);
  const top8 = (arr: Jersey[]): Jersey[] => {
    const sorted = [...arr].sort(byFame);
    const seen = new Set<string>();
    const pick: Jersey[] = [];
    for (const p of sorted) {
      if (pick.length >= 8) break;
      if (seen.has(team(p))) continue;
      seen.add(team(p));
      pick.push(p);
    }
    for (const p of sorted) {
      if (pick.length >= 8) break;
      if (!pick.includes(p)) pick.push(p);
    }
    return pick;
  };
  const shirts = all.filter((p) => !isOuterwear(p));
  // Retro skips the shirts already in Nations, so the two tabs never repeat.
  const national = top8(shirts.filter(isNat));
  const inNational = new Set(national.map((p) => p.id));
  const featured = {
    classic: top8(shirts.filter((p) => !isRetro(p) && prodYear(p) >= 2022)),
    retro: top8(shirts.filter((p) => isRetro(p) && !inNational.has(p.id))),
    national,
    windbreakers: top8(all.filter(isOuterwear)),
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
    : all.filter(isOuterwear).slice(0, 8);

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
