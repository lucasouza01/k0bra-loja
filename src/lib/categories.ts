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
      const count = await prisma.category.count();
      if (count === 0) {
        for (const c of DEFAULTS) {
          await prisma.category.upsert({ where: { slug: c.slug }, update: {}, create: c });
        }
      }
    })().catch((e) => {
      readyPromise = null;
      throw e;
    });
  }
  return readyPromise;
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
