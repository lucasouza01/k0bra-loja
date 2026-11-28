import "server-only";
import { getActiveProducts } from "./products";
import { isOuterwear, toSlug, type Jersey } from "@/data/catalog";
import { famousFirst, teamsOf, type TeamChip } from "./ranking";
import { salesByProduct } from "./sales";
import { deriveCollection, deriveLeague, leagueRank, isCountry, regionOf, regionRank, clubRank } from "./taxonomy";

/** A product's collection: its explicit field, else derived from the title. */
export function collectionOf(p: Jersey): string {
  return p.collection?.trim() || deriveCollection(p.title);
}

/** A product's league: its explicit field, else derived from the collection. */
export function leagueOf(p: Jersey): string {
  return p.league?.trim() || deriveLeague(collectionOf(p));
}

/**
 * Collections (per club/nation) and leagues, derived live from active products'
 * `collection` and `league` fields. No separate table — the groupings follow
 * the catalog, so importing products also updates what customers can browse.
 */
export type GroupCard = {
  name: string;
  slug: string;
  kind: string; // club | national | retro (from the first product)
  count: number;
  sample: Jersey; // for the cover image / graphic fallback
};

function group(products: Jersey[], pick: (p: Jersey) => string | null | undefined): GroupCard[] {
  const map = new Map<string, GroupCard>();
  for (const p of products) {
    const name = pick(p)?.trim();
    if (!name) continue;
    const slug = toSlug(name);
    const cur = map.get(slug);
    if (cur) cur.count++;
    else map.set(slug, { name, slug, kind: p.category, count: 1, sample: p });
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export async function listCollections(): Promise<GroupCard[]> {
  return group(await getActiveProducts(), collectionOf);
}

export async function listLeagues(): Promise<GroupCard[]> {
  const leagues = group(await getActiveProducts(), leagueOf);
  // Order by the preferred league sequence, then alphabetically.
  return leagues.sort((a, b) => leagueRank(a.name) - leagueRank(b.name) || a.name.localeCompare(b.name));
}

// ---- Browse funnel: Clubs → Leagues → Club, and Nations → by region ----

/** Club leagues only (every league except the "National Teams" bucket). */
export async function listClubLeagues(): Promise<GroupCard[]> {
  const leagues = await listLeagues();
  return leagues.filter((l) => l.name !== "National Teams");
}

/** Club collections that belong to a given league slug (famous clubs first). */
export async function clubsInLeague(slug: string): Promise<{ name: string; clubs: GroupCard[] }> {
  const products = (await getActiveProducts()).filter((p) => {
    const l = leagueOf(p);
    return l && toSlug(l) === slug && !isCountry(collectionOf(p));
  });
  const clubs = group(products, collectionOf).sort(
    (a, b) => clubRank(a.name) - clubRank(b.name) || a.name.localeCompare(b.name),
  );
  const name = products[0] ? leagueOf(products[0]) : slug;
  return { name, clubs };
}

/** National-team collections grouped by continent/region. */
export async function listNationsByRegion(): Promise<{ region: string; nations: GroupCard[] }[]> {
  const products = (await getActiveProducts()).filter((p) => isCountry(collectionOf(p)));
  const nations = group(products, collectionOf);
  const byRegion = new Map<string, GroupCard[]>();
  for (const n of nations) {
    const region = regionOf(n.name);
    (byRegion.get(region) ?? byRegion.set(region, []).get(region)!).push(n);
  }
  return [...byRegion.entries()]
    .map(([region, list]) => ({ region, nations: list.sort((a, b) => a.name.localeCompare(b.name)) }))
    .sort((a, b) => regionRank(a.region) - regionRank(b.region));
}

/**
 * One team's page: its kits with the legendary ones first (famousFirst), plus
 * a row of related teams — other nations for a national team, clubs of the same
 * league for a club (falls back to the most famous clubs) — most famous first.
 */
export async function productsInCollection(
  slug: string,
): Promise<{ name: string; items: Jersey[]; related: TeamChip[] }> {
  const [products, sales] = await Promise.all([getActiveProducts(), salesByProduct()]);
  const mine = products.filter((p) => toSlug(collectionOf(p)) === slug);
  const name = mine[0] ? collectionOf(mine[0]) : slug;
  const items = famousFirst(mine, sales);

  const shirts = products.filter((p) => !isOuterwear(p) && toSlug(collectionOf(p)) !== slug);
  let pool: Jersey[];
  if (isCountry(name)) {
    pool = shirts.filter((p) => isCountry(collectionOf(p)));
  } else {
    const league = mine[0] ? leagueOf(mine[0]) : "";
    const sameLeague = league ? shirts.filter((p) => !isCountry(collectionOf(p)) && leagueOf(p) === league) : [];
    pool = sameLeague.length >= 4 ? sameLeague : shirts.filter((p) => !isCountry(collectionOf(p)));
  }
  return { name, items, related: teamsOf(pool).slice(0, 16) };
}

export async function productsInLeague(slug: string): Promise<{ name: string; items: Jersey[] }> {
  const products = await getActiveProducts();
  const items = products.filter((p) => { const l = leagueOf(p); return l && toSlug(l) === slug; });
  return { name: items[0] ? leagueOf(items[0]) : slug, items };
}
