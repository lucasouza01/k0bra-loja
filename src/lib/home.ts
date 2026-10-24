import "server-only";
import { getActiveProducts } from "./products";
import { collectionOf } from "./collections";
import { clubRank, nationRank, isCountry } from "./taxonomy";
import { toSlug, type Jersey } from "@/data/catalog";

export type TeamTile = {
  name: string;
  slug: string;
  kind: "club" | "nation";
  initials: string;
  bg: string;
  fg: string;
};

export type NationCard = { name: string; slug: string; count: number; sample: Jersey };

export type HomeData = {
  modernClassics: Jersey[];
  featuredTeams: TeamTile[];
  nations: NationCard[];
  retro: Jersey[];
  specials: Jersey[];
  windbreakers: Jersey[];
};

function year(title: string): number {
  const m = title.match(/\b(19|20)\d{2}\b/);
  return m ? Number(m[0]) : 0;
}

function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
  return name.trim().slice(0, 2).toUpperCase();
}

export async function getHomeData(): Promise<HomeData> {
  const all = await getActiveProducts();

  const retroAll = all.filter((p) => p.category === "retro");

  // "Modern classics": retro pieces from 2000 onwards, most recent first.
  const modernClassics = retroAll
    .filter((p) => year(p.title) >= 2000)
    .sort((a, b) => year(b.title) - year(a.title))
    .slice(0, 8);

  // Retro, most notable first (by club/nation fame), then by recency.
  const retro = [...retroAll]
    .sort((a, b) => clubRank(collectionOf(a)) - clubRank(collectionOf(b)) || year(b.title) - year(a.title))
    .slice(0, 16);

  const specials = all.filter((p) => /\bspecial\b/i.test(p.title)).slice(0, 8);
  const windbreakers = all
    .filter((p) => /\b(jacket|windbreak\w*|sweatshirt|track ?top|tracksuit|hoodie)\b/i.test(p.title))
    .slice(0, 8);

  // Nations: group by nation (authority = the collection name is a country, so
  // clubs never leak in even if a product's category is off), famous first, 16.
  const nationMap = new Map<string, NationCard>();
  for (const p of all) {
    const name = collectionOf(p);
    if (!name || !isCountry(name)) continue;
    const slug = toSlug(name);
    const cur = nationMap.get(slug);
    if (cur) cur.count++;
    else nationMap.set(slug, { name, slug, count: 1, sample: p });
  }
  const nations = [...nationMap.values()]
    .sort((a, b) => nationRank(a.name) - nationRank(b.name) || a.name.localeCompare(b.name))
    .slice(0, 16);

  // Featured teams: the most famous clubs + nations that exist in the catalogue.
  const clubMap = new Map<string, Jersey>();
  const natMap = new Map<string, Jersey>();
  for (const p of all) {
    const name = collectionOf(p);
    if (!name) continue;
    const slug = toSlug(name);
    if (isCountry(name)) {
      if (!natMap.has(slug)) natMap.set(slug, p);
    } else {
      if (!clubMap.has(slug)) clubMap.set(slug, p);
    }
  }
  const topClubs = [...clubMap.entries()]
    .sort((a, b) => clubRank(collectionOf(a[1])) - clubRank(collectionOf(b[1])))
    .slice(0, 5);
  const topNations = [...natMap.entries()]
    .sort((a, b) => nationRank(collectionOf(a[1])) - nationRank(collectionOf(b[1])))
    .slice(0, 3);
  const tile = (slug: string, p: Jersey, kind: "club" | "nation"): TeamTile => {
    const name = collectionOf(p);
    return {
      name,
      slug,
      kind,
      initials: initials(name),
      bg: p.colorway?.primary ?? "#141414",
      fg: p.colorway?.secondary ?? "#f6f5f1",
    };
  };
  const featuredTeams = [
    ...topClubs.map(([slug, p]) => tile(slug, p, "club")),
    ...topNations.map(([slug, p]) => tile(slug, p, "nation")),
  ];

  return { modernClassics, featuredTeams, nations, retro, specials, windbreakers };
}
