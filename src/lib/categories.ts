import "server-only";
import type { Category } from "@prisma/client";
import { prisma } from "./prisma";
import { ensureSchema } from "./db-bootstrap";

/** The categories the storefront ships with; seeded once if the table is empty. */
const DEFAULTS = [
  { slug: "club", label: "Club Jerseys", order: 1 },
  { slug: "national", label: "National Teams", order: 2 },
  { slug: "retro", label: "Retro", order: 3 },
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

function titleCase(slug: string): string {
  return slug.replace(/[-_]+/g, " ").replace(/\b\w/g, (m) => m.toUpperCase());
}

/**
 * Create a Category row for every category value actually used by products that
 * doesn't have one yet. Returns how many were created.
 */
export async function syncCategoriesFromProducts(): Promise<number> {
  await ensureCategories();
  const used = await prisma.product.findMany({ distinct: ["category"], select: { category: true } });
  const existing = new Set((await prisma.category.findMany({ select: { slug: true } })).map((c) => c.slug));
  let created = 0;
  let order = 10;
  for (const { category } of used) {
    const slug = category?.trim();
    if (!slug || existing.has(slug)) continue;
    await prisma.category.create({ data: { slug, label: titleCase(slug), order: order++ } });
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
  description: string;
  imageUrl: string | null;
  order: number;
  active: boolean;
};

export async function createCategory(input: CategoryInput) {
  await ensureCategories();
  return prisma.category.create({ data: input });
}

export async function updateCategory(id: string, input: CategoryInput) {
  await ensureCategories();
  return prisma.category.update({ where: { id }, data: input });
}

export async function deleteCategory(id: string) {
  await ensureCategories();
  return prisma.category.delete({ where: { id } });
}

export async function countProductsInCategory(slug: string) {
  return prisma.product.count({ where: { category: slug } });
}

export async function getCategoryBySlug(slug: string): Promise<Category | null> {
  await ensureCategories();
  return prisma.category.findUnique({ where: { slug } });
}

/** Map a storefront listing route slug to the category slug it displays. */
export const LISTING_TO_CATEGORY: Record<string, string> = {
  clubs: "club",
  "national-teams": "national",
  retro: "retro",
};
