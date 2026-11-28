import "server-only";
import { unstable_cache } from "next/cache";
import { bust, TAGS } from "./cache";
import type { Category } from "@prisma/client";
import { prisma } from "./prisma";
import { ensureSchema } from "./db-bootstrap";
import { toSlug } from "@/data/catalog";
import { deriveCollection, deriveLeague, isCountry, leagueRank } from "./taxonomy";

/** The categories the storefront ships with; seeded once if the table is empty. */
const DEFAULTS = [
  { slug: "club", label: "Club Jerseys", kind: "base", order: 1 },
  { slug: "national", label: "National Teams", kind: "base", order: 2 },
  { slug: "retro", label: "Retro", kind: "base", order: 3 },
];

let readyPromise: Promise<void> | null = null;
async function ensureCategories() {
  if (!readyPromise) {
    readyPromise = (async () => {
      await ensureSchema();
      // Always make sure the three core storefront categories exist. upsert with
      // an empty update is a no-op when they're already there, so it never
      // overwrites admin edits or creates duplicates — it just restores any that
      // are missing (e.g. if one was deleted or never seeded).
      for (const c of DEFAULTS) {
        await prisma.category.upsert({ where: { slug: c.slug }, update: {}, create: c });
      }
    })().catch((e) => {
      readyPromise = null;
      throw e;
    });
  }
  return readyPromise;
}

/**
 * Build the category list from the actual catalogue: the base categories plus
 * one per LEAGUE (Serie A, La Liga…) and one per NATION (Portugal, Brazil…),
 * derived from each product's name (or its explicit collection/league). Creates
 * only what's missing — existing rows (and admin edits) are left untouched.
 * Returns how many were created.
 */
export async function syncCategoriesFromProducts(): Promise<number> {
  await ensureCategories();
  const products = await prisma.product.findMany({
    select: { title: true, category: true, collection: true, league: true },
  });
  const existing = new Set((await prisma.category.findMany({ select: { slug: true } })).map((c) => c.slug));

  // Collect the wanted league/nation categories (slug → {label, kind}), de-duped.
  const wanted = new Map<string, { label: string; kind: string }>();
  for (const p of products) {
    const coll = p.collection?.trim() || deriveCollection(p.title);
    const league = p.league?.trim() || deriveLeague(coll);
    if (coll && (p.category === "national" || isCountry(coll))) {
      wanted.set(toSlug(coll), { label: coll, kind: "nation" }); // a nation
    }
    if (league && league !== "National Teams") {
      wanted.set(toSlug(league), { label: league, kind: "league" }); // a league
    }
  }

  let created = 0;
  for (const [slug, { label, kind }] of wanted) {
    if (!slug || existing.has(slug)) continue;
    // Leagues follow the preferred sequence (100+rank); nations come after (500).
    const order = kind === "league" ? 100 + leagueRank(label) : 500;
    await prisma.category.create({ data: { slug, label, kind, order } });
    existing.add(slug);
    created++;
  }
  return created;
}

export async function listCategories(onlyActive = false): Promise<Category[]> {
  await ensureCategories();
  return prisma.category.findMany({
    where: onlyActive ? { active: true } : undefined,
    orderBy: [{ order: "asc" }, { label: "asc" }],
  });
}

export type CategoryInput = {
  slug: string;
  label: string;
  kind?: string;
  description: string;
  imageUrl: string | null;
  homeSection?: string | null;
  order: number;
  active: boolean;
};

/**
 * For each homepage rail with at least one category pinned to it, the list of
 * category slugs feeding that rail. Used by the home page to override a rail's
 * automatic selection with the admin's picks.
 */
export async function getHomeSectionCategories(): Promise<Record<string, string[]>> {
  try {
    return await loadHomeSections();
  } catch {
    return {}; // column not present yet / DB unavailable → no overrides
  }
}

const loadHomeSections = unstable_cache(
  async (): Promise<Record<string, string[]>> => {
    await ensureCategories();
    const rows = await prisma.category.findMany({
      where: { active: true, homeSection: { not: null } },
      select: { slug: true, homeSection: true },
    });
    const map: Record<string, string[]> = {};
    for (const r of rows) {
      if (!r.homeSection) continue;
      (map[r.homeSection] ??= []).push(r.slug);
    }
    return map;
  },
  ["home-sections-v1"],
  { tags: [TAGS.categories], revalidate: 300 },
);

export async function createCategory(input: CategoryInput) {
  await ensureCategories();
  const res = await prisma.category.create({ data: input });
  bust(TAGS.categories);
  return res;
}

export async function updateCategory(id: string, input: CategoryInput) {
  await ensureCategories();
  const res = await prisma.category.update({ where: { id }, data: input });
  bust(TAGS.categories);
  return res;
}

export async function deleteCategory(id: string) {
  await ensureCategories();
  const res = await prisma.category.delete({ where: { id } });
  bust(TAGS.categories);
  return res;
}

export async function countProductsInCategory(slug: string) {
  return prisma.product.count({ where: { category: slug } });
}

/**
 * Product counts for every category slug at once — base categories counted by
 * `category`, league/nation categories counted by the products derived into
 * them. Used by the admin Categories list so each row shows a real number.
 */
export async function getCategoryCounts(): Promise<Record<string, number>> {
  const products = await prisma.product.findMany({
    where: { status: "active" },
    select: { title: true, category: true, categories: true, collection: true, league: true },
  });
  const counts: Record<string, number> = {};
  const bump = (s?: string | null) => {
    if (s) counts[s] = (counts[s] ?? 0) + 1;
  };
  for (const p of products) {
    bump(p.category);
    for (const c of p.categories ?? []) if (c !== p.category) bump(c);
    const coll = p.collection?.trim() || deriveCollection(p.title);
    const league = p.league?.trim() || deriveLeague(coll);
    if (coll && (p.category === "national" || isCountry(coll))) bump(toSlug(coll));
    if (league && league !== "National Teams") bump(toSlug(league));
  }
  return counts;
}

/** One category (listing banner), cached across requests; busted on admin edits. */
export const getCategoryBySlug = unstable_cache(
  async (slug: string): Promise<Category | null> => {
    await ensureCategories();
    return prisma.category.findUnique({ where: { slug } });
  },
  ["category-by-slug-v1"],
  { tags: [TAGS.categories], revalidate: 300 },
);

/** Map a storefront listing route slug to the category slug it displays. */
export const LISTING_TO_CATEGORY: Record<string, string> = {
  clubs: "club",
  "national-teams": "national",
  nations: "national",
  retro: "retro",
};
