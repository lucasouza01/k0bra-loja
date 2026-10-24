import "server-only";
import { getActiveProducts } from "./products";
import { toSlug, type Jersey } from "@/data/catalog";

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
  return group(await getActiveProducts(), (p) => p.collection);
}

export async function listLeagues(): Promise<GroupCard[]> {
  return group(await getActiveProducts(), (p) => p.league);
}

export async function productsInCollection(slug: string): Promise<{ name: string; items: Jersey[] }> {
  const products = await getActiveProducts();
  const items = products.filter((p) => p.collection && toSlug(p.collection) === slug);
  return { name: items[0]?.collection ?? slug, items };
}

export async function productsInLeague(slug: string): Promise<{ name: string; items: Jersey[] }> {
  const products = await getActiveProducts();
  const items = products.filter((p) => p.league && toSlug(p.league) === slug);
  return { name: items[0]?.league ?? slug, items };
}
