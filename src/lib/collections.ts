import "server-only";
import { getActiveProducts } from "./products";
import { toSlug, type Jersey } from "@/data/catalog";
import { deriveCollection, deriveLeague, leagueRank } from "./taxonomy";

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

export async function productsInCollection(slug: string): Promise<{ name: string; items: Jersey[] }> {
  const products = await getActiveProducts();
  const items = products.filter((p) => toSlug(collectionOf(p)) === slug);
  return { name: items[0] ? collectionOf(items[0]) : slug, items };
}

export async function productsInLeague(slug: string): Promise<{ name: string; items: Jersey[] }> {
  const products = await getActiveProducts();
  const items = products.filter((p) => { const l = leagueOf(p); return l && toSlug(l) === slug; });
  return { name: items[0] ? leagueOf(items[0]) : slug, items };
}
