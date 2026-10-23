import "server-only";
import { Prisma, type Product } from "@prisma/client";
import { prisma } from "./prisma";
import { ensureSchema } from "./db-bootstrap";
import { jerseys as SEED, type CategoryId, type Colorway, type Jersey, type Kit } from "@/data/catalog";

/**
 * Make the database usable on first read, with no build-time DB dependency and
 * no manual commands: apply the (idempotent) schema, then seed the 17 demo
 * jerseys if the product table is empty. It only seeds when empty, so admin
 * edits are never overwritten. Guarded to run once per server instance.
 */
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
      await ensureSchema();
      const count = await prisma.product.count();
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
    salePriceEur: p.salePriceEur,
    imageUrl: p.imageUrl,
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
  salePriceEur?: number | null;
  imageUrl?: string | null;
  stock: number;
  isNew: boolean;
  sizes: string[];
  colorway: Colorway;
};

function toData(input: ProductInput) {
  return {
    ...input,
    salePriceEur: input.salePriceEur ?? null,
    imageUrl: input.imageUrl ?? null,
    colorway: input.colorway as unknown as Prisma.InputJsonValue,
  };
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

/** Create or update a product keyed by slug — used by the CSV import. */
export async function upsertProductBySlug(input: ProductInput) {
  const data = toData(input);
  return prisma.product.upsert({ where: { slug: input.slug }, update: data, create: data });
}

// ---- CSV import / export ----

export const PRODUCT_CSV_HEADER = [
  "slug", "title", "team", "category", "kit", "season", "priceEur", "salePriceEur",
  "imageUrl", "stock", "isNew", "sizes", "primary", "secondary", "number", "numberColor",
  "pattern", "description",
] as const;

/** One product as a CSV row (sizes joined by "|"; colourway flattened). */
export function productToCsvRow(j: Jersey): (string | number | boolean)[] {
  return [
    j.slug, j.title, j.team, j.category, j.kit, j.season, j.priceEur, j.salePriceEur ?? "",
    j.imageUrl ?? "", j.stock, j.isNew, j.sizes.join("|"),
    j.colorway.primary, j.colorway.secondary, j.colorway.number, j.colorway.numberColor, j.colorway.pattern,
    j.description,
  ];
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
