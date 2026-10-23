import "server-only";
import { Prisma, type Product } from "@prisma/client";
import { prisma } from "./prisma";
import { jerseys as SEED, type CategoryId, type Colorway, type Jersey, type Kit } from "@/data/catalog";

/**
 * Seed the 17 demo jerseys the first time the DB is read while empty. This makes
 * a fresh deployment (e.g. Vercel + a new Neon database) populate itself on the
 * first request — no manual seed step. It only runs when the table is empty, so
 * admin edits are never overwritten. Guarded to run once per server instance.
 */
let seedPromise: Promise<void> | null = null;
async function ensureSeeded() {
  if (!seedPromise) {
    seedPromise = (async () => {
      const count = await prisma.product.count();
      if (count > 0) return;
      for (const j of SEED) {
        await prisma.product.upsert({
          where: { slug: j.slug },
          update: {},
          create: {
            slug: j.slug,
            title: j.title,
            team: j.team,
            description: j.description,
            category: j.category,
            kit: j.kit,
            season: j.season,
            priceEur: j.priceEur,
            stock: j.stock,
            isNew: j.isNew,
            sizes: j.sizes,
            colorway: j.colorway as unknown as Prisma.InputJsonValue,
          },
        });
      }
    })().catch((e) => {
      seedPromise = null; // allow retry on next request if seeding failed
      throw e;
    });
  }
  return seedPromise;
}

/** Map a DB row to the serializable `Jersey` shape the storefront components use. */
function mapProduct(p: Product): Jersey {
  return {
    id: p.id,
    slug: p.slug,
    title: p.title,
    team: p.team,
    description: p.description,
    category: p.category as CategoryId,
    kit: p.kit as Kit,
    season: p.season,
    priceEur: p.priceEur,
    sizes: p.sizes,
    stock: p.stock,
    isNew: p.isNew,
    colorway: p.colorway as unknown as Colorway,
  };
}

const ORDER: Prisma.ProductOrderByWithRelationInput[] = [{ isNew: "desc" }, { createdAt: "desc" }];

export async function getAllProducts(): Promise<Jersey[]> {
  await ensureSeeded();
  const rows = await prisma.product.findMany({ orderBy: ORDER });
  return rows.map(mapProduct);
}

export async function getProductBySlug(slug: string): Promise<Jersey | null> {
  await ensureSeeded();
  const p = await prisma.product.findUnique({ where: { slug } });
  return p ? mapProduct(p) : null;
}

export async function getProductById(id: string): Promise<Jersey | null> {
  await ensureSeeded();
  const p = await prisma.product.findUnique({ where: { id } });
  return p ? mapProduct(p) : null;
}

export async function getProductsForListing(slug: string): Promise<Jersey[]> {
  await ensureSeeded();
  switch (slug) {
    case "new-arrivals":
      return (await prisma.product.findMany({ where: { isNew: true }, orderBy: ORDER })).map(mapProduct);
    case "jerseys":
      return getAllProducts();
    case "clubs":
      return (await prisma.product.findMany({ where: { category: "club" }, orderBy: ORDER })).map(mapProduct);
    case "national-teams":
      return (await prisma.product.findMany({ where: { category: "national" }, orderBy: ORDER })).map(mapProduct);
    case "retro":
      return (await prisma.product.findMany({ where: { category: "retro" }, orderBy: ORDER })).map(mapProduct);
    default:
      return [];
  }
}

export async function getRelatedProducts(jersey: Jersey, count = 4): Promise<Jersey[]> {
  await ensureSeeded();
  const same = await prisma.product.findMany({
    where: { category: jersey.category, id: { not: jersey.id } },
    take: count,
    orderBy: ORDER,
  });
  if (same.length >= count) return same.slice(0, count).map(mapProduct);
  const fill = await prisma.product.findMany({
    where: { category: { not: jersey.category }, id: { not: jersey.id } },
    take: count - same.length,
    orderBy: ORDER,
  });
  return [...same, ...fill].slice(0, count).map(mapProduct);
}

// ---- Admin mutations ----

export type ProductInput = {
  slug: string;
  title: string;
  team: string;
  description: string;
  category: CategoryId;
  kit: Kit;
  season: string;
  priceEur: number;
  stock: number;
  isNew: boolean;
  sizes: string[];
  colorway: Colorway;
};

function toData(input: ProductInput) {
  return { ...input, colorway: input.colorway as unknown as Prisma.InputJsonValue };
}

export async function createProduct(input: ProductInput) {
  return prisma.product.create({ data: toData(input) });
}

export async function updateProduct(id: string, input: ProductInput) {
  return prisma.product.update({ where: { id }, data: toData(input) });
}

export async function deleteProduct(id: string) {
  return prisma.product.delete({ where: { id } });
}

export async function countProducts() {
  await ensureSeeded();
  return prisma.product.count();
}

export async function countLowStock(threshold = 12) {
  await ensureSeeded();
  return prisma.product.count({ where: { stock: { lte: threshold } } });
}
