import "server-only";
import { Prisma, type Product } from "@prisma/client";
import { prisma } from "./prisma";
import { SCHEMA_SQL } from "./schema-sql";
import { jerseys as SEED, type CategoryId, type Colorway, type Jersey, type Kit } from "@/data/catalog";

/**
 * Make the database usable on first read, with no build-time DB dependency and
 * no manual commands:
 *  1. If the tables don't exist yet (fresh Neon DB), apply the Prisma migration
 *     SQL (shipped via `outputFileTracingIncludes` in next.config.ts).
 *  2. If the product table is empty, seed the 17 demo jerseys (idempotent). It
 *     only seeds when empty, so admin edits are never overwritten.
 * Guarded to run once per server instance.
 */
function isMissingSchema(e: unknown): boolean {
  if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2021") return true;
  return /does not exist|P2021/i.test(String(e));
}

async function applyMigrations() {
  for (const raw of SCHEMA_SQL.split(";")) {
    const stmt = raw.replace(/--.*$/gm, "").trim();
    if (!stmt) continue;
    try {
      await prisma.$executeRawUnsafe(stmt);
    } catch (err) {
      if (/already exists|duplicate/i.test(String(err))) continue; // idempotent
      throw err;
    }
  }
}

async function seedAll() {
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
}

let readyPromise: Promise<void> | null = null;
async function ensureSeeded() {
  if (!readyPromise) {
    readyPromise = (async () => {
      let count: number;
      try {
        count = await prisma.product.count();
      } catch (e) {
        if (!isMissingSchema(e)) throw e;
        await applyMigrations();
        count = 0;
      }
      if (count === 0) await seedAll();
    })().catch((e) => {
      readyPromise = null; // allow retry on next request if it failed
      throw e;
    });
  }
  return readyPromise;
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
  return prisma.product.count({ where: { stock: { lte: threshold, gt: 0 } } });
}

export async function countOutOfStock() {
  await ensureSeeded();
  return prisma.product.count({ where: { stock: { lte: 0 } } });
}
