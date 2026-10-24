import "server-only";
import { getActiveProducts } from "./products";
import { collectionOf } from "./collections";
import { clubRank, nationRank, isCountry } from "./taxonomy";
import { toSlug, type Jersey } from "@/data/catalog";

export type TeamCard = { name: string; slug: string; count: number; sample: Jersey };

export type HomeData = {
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

export async function getHomeData(): Promise<HomeData> {
  const all = await getActiveProducts();

  const retroAll = all.filter((p) => p.category === "retro");

  // "Modern classics": retro pieces from 2000 onwards, most recent first.
  const modernClassics = retroAll
    .filter((p) => year(p.title) >= 2000)
    .sort((a, b) => year(b.title) - year(a.title))
    .slice(0, 8);

  // Retro, most notable first (by club/nation fame), then by recency. More items.
  const retro = [...retroAll]
    .sort((a, b) => clubRank(collectionOf(a)) - clubRank(collectionOf(b)) || year(b.title) - year(a.title))
    .slice(0, 24);

  const specials = all.filter((p) => /\bspecial\b/i.test(p.title)).slice(0, 8);
  const windbreakers = all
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

  return { modernClassics, featuredClubs, nations, retro, specials, windbreakers };
}
