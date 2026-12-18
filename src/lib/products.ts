import "server-only";
import { Prisma, type Product } from "@prisma/client";
import { prisma } from "./prisma";
import { ensureSchema } from "./db-bootstrap";
import { inCategory, isRetro, isOuterwear, type CategoryId, type Colorway, type Jersey, type Kit, type ProductStatus } from "@/data/catalog";
import { REAL_PRODUCTS as SEED } from "@/data/real-catalog";
import { rankSimilar } from "./similarity";
import { famousFirst } from "./ranking";
import { salesByProduct } from "./sales";
import { cache } from "react";
import { unstable_cache } from "next/cache";
import { bust, TAGS } from "./cache";
import { deriveCollection, isCountry } from "./taxonomy";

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
    categories: p.categories ?? [],
    kit: p.kit as Kit,
    season: p.season,
    priceEur: p.priceEur,
    salePriceEur: p.salePriceEur,
    costEur: p.costEur,
    sku: p.sku,
    status: (p.status as ProductStatus) ?? "active",
    collection: p.collection,
    league: p.league,
    imageUrl: p.imageUrl,
    images: p.images ?? [],
    sizes: p.sizes,
    stock: p.stock,
    stockBySize: (p.stockBySize as Record<string, number> | null) ?? null,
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

/**
 * The active catalogue, cached across requests (tag "products", 5 min safety
 * window) and de-duplicated within a request. Admin writes and stock changes
 * bust the tag, so edits show up immediately.
 */
const loadActiveProducts = unstable_cache(
  async (): Promise<Jersey[]> => {
    await ensureSeeded();
    const rows = await prisma.product.findMany({ where: { status: "active" }, orderBy: ORDER });
    return rows.map(mapProduct);
  },
  ["active-products-v1"],
  { tags: [TAGS.products], revalidate: 300 },
);
export const getActiveProducts = cache(loadActiveProducts);

/**
 * Storefront search over active products. Matches each whitespace-separated
 * term (case-insensitive) against the title, team, collection and league, so a
 * multi-word query like "milan retro" narrows results. Empty query → [].
 */
export async function searchProducts(query: string, limit = 60): Promise<Jersey[]> {
  await ensureSeeded();
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean).slice(0, 6);
  if (terms.length === 0) return [];
  const rows = await prisma.product.findMany({
    where: {
      status: "active",
      AND: terms.map((term) => ({
        OR: [
          { title: { contains: term, mode: "insensitive" } },
          { team: { contains: term, mode: "insensitive" } },
          { collection: { contains: term, mode: "insensitive" } },
          { league: { contains: term, mode: "insensitive" } },
        ],
      })),
    },
    orderBy: ORDER,
    take: limit,
  });
  return rows.map(mapProduct);
}

/**
 * Instant search suggestions (navbar / menu search box): the same matching as
 * `searchProducts`, but over the cached active catalogue — no DB round-trip per
 * keystroke. Most famous first; photo-less and sold-out items go last.
 */
export async function suggestProducts(query: string, limit = 6): Promise<Jersey[]> {
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean).slice(0, 6);
  if (terms.length === 0) return [];
  const hay = (p: Jersey) => [p.title, p.team, p.collection ?? "", p.league ?? ""].join(" ").toLowerCase();
  const hits = (await getActiveProducts()).filter((p) => {
    const h = hay(p);
    return terms.every((t) => h.includes(t));
  });
  // Most famous first (like the listings), sold-out last.
  const ranked = famousFirst(hits, await salesByProduct());
  return [...ranked.filter((p) => p.stock > 0), ...ranked.filter((p) => p.stock <= 0)].slice(0, limit);
}

export async function getProductBySlug(slug: string): Promise<Jersey | null> {
  // Storefront: only an active product is publicly visible — served from the
  // cached active catalogue (no extra DB round-trip).
  return (await getActiveProducts()).find((p) => p.slug === slug) ?? null;
}

export async function getProductById(id: string): Promise<Jersey | null> {
  await ensureSeeded();
  const p = await prisma.product.findUnique({ where: { id } });
  return p ? mapProduct(p) : null;
}

export async function getProductsForListing(slug: string): Promise<Jersey[]> {
  // All listings filter the cached active catalogue (no extra DB round-trip).
  switch (slug) {
    case "windbreakers":
      // Mirror the homepage windbreakers rail: products pinned to a
      // "windbreakers" category, else matched by title keyword.
      return (await getActiveProducts()).filter(isOuterwear);
    case "jerseys":
      return getActiveProducts();
    case "clubs":
      return (await getActiveProducts()).filter((p) => p.category === "club");
    case "national-teams":
      return (await getActiveProducts()).filter((p) => p.category === "national");
    case "retro":
      // Retro = explicitly tagged retro OR any kit from before 2022 (by season).
      // Shirts only — jackets / sweatshirts live on /windbreakers.
      return (await getActiveProducts())
        .filter((p) => isRetro(p) && !isOuterwear(p));
    case "nations":
      // Every national-team SHIRT (by the team in the title, not only the
      // "national" category — some imports carry a wrong category).
      return (await getActiveProducts())
        .filter((p) => isCountry(p.collection?.trim() || deriveCollection(p.title)) && !isOuterwear(p));
    case "specials":
      // Special / limited / alternate editions: a "specials" category or the
      // word in the title.
      return (await getActiveProducts())
        .filter((p) => inCategory(p, "specials") || /\b(special|limited|anniversary|concept)\b/i.test(p.title));
    default:
      return [];
  }
}

/**
 * "Goes well with" for a product (post-purchase upsell etc.), using the smart
 * similarity engine: same team, same world (nations / league), same era,
 * matching jacket, iconic kits — never an arbitrary slice of the category.
 */
export async function getRelatedProducts(jersey: Jersey, count = 4): Promise<Jersey[]> {
  const all = await getActiveProducts();
  return rankSimilar(jersey, all, { limit: count, perTeam: 2 }).map((s) => s.product);
}

// ---- Admin mutations ----

export type ProductInput = {
  slug: string;
  title: string;
  team: string;
  description: string;
  category: CategoryId;
  categories?: string[] | null;
  kit: Kit;
  season: string;
  priceEur: number;
  salePriceEur?: number | null;
  costEur?: number | null;
  sku?: string | null;
  status?: ProductStatus;
  collection?: string | null;
  league?: string | null;
  imageUrl?: string | null;
  images?: string[] | null;
  stock: number;
  stockBySize?: Record<string, number> | null;
  isNew: boolean;
  sizes: string[];
  colorway: Colorway;
};

function toData(input: ProductInput) {
  return {
    ...input,
    // Set extras when provided (an empty array clears them); leave untouched
    // when undefined, so a Shopify re-import never wipes manually-set extras.
    categories: input.categories ?? undefined,
    salePriceEur: input.salePriceEur ?? null,
    costEur: input.costEur ?? null,
    sku: input.sku ?? null,
    status: input.status ?? "active",
    collection: input.collection ?? null,
    league: input.league ?? null,
    imageUrl: input.imageUrl ?? null,
    images: input.images ?? [],
    stockBySize: input.stockBySize
      ? (input.stockBySize as unknown as Prisma.InputJsonValue)
      : Prisma.DbNull,
    colorway: input.colorway as unknown as Prisma.InputJsonValue,
  };
}

export async function createProduct(input: ProductInput) {
  const res = await prisma.product.create({ data: toData(input) });
  bust(TAGS.products);
  return res;
}

export async function updateProduct(id: string, input: ProductInput) {
  const res = await prisma.product.update({ where: { id }, data: toData(input) });
  bust(TAGS.products);
  return res;
}

/**
 * Swap two images in a product's gallery by index (provisional admin helper,
 * e.g. to fix the order of imported photos). No-op when an index is out of
 * range. Keeps imageUrl pointing at the first image.
 */
export async function swapProductImages(id: string, i: number, j: number) {
  const p = await prisma.product.findUnique({ where: { id }, select: { images: true } });
  if (!p) return;
  const imgs = [...(p.images ?? [])];
  if (i < 0 || j < 0 || i >= imgs.length || j >= imgs.length || i === j) return;
  [imgs[i], imgs[j]] = [imgs[j], imgs[i]];
  const res = await prisma.product.update({ where: { id }, data: { images: imgs, imageUrl: imgs[0] ?? null } });
  bust(TAGS.products);
  return res;
}

/**
 * Reorder the leading images of a product's gallery by a permutation of 0-based
 * indices (provisional admin helper). `perm[k]` is the OLD index that should end
 * up at NEW position k. Any images not referenced by `perm` are kept after, in
 * their original order. No-op when the gallery is too short for `perm`.
 */
export async function reorderProductImages(id: string, perm: number[]) {
  const p = await prisma.product.findUnique({ where: { id }, select: { images: true } });
  if (!p) return;
  const imgs = [...(p.images ?? [])];
  if (perm.some((i) => i < 0 || i >= imgs.length)) return; // not enough images → no-op
  const lead = perm.map((i) => imgs[i]);
  const rest = imgs.filter((_, i) => !perm.includes(i)); // trailing images, order kept
  const next = [...lead, ...rest];
  const res = await prisma.product.update({ where: { id }, data: { images: next, imageUrl: next[0] ?? null } });
  bust(TAGS.products);
  return res;
}

export async function deleteProduct(id: string) {
  const res = await prisma.product.delete({ where: { id } });
  bust(TAGS.products);
  return res;
}

/** Remove every product (used by the "replace catalog" import option). Orders
 * are unaffected — OrderItem keeps its own snapshot and a nullable productId. */
export async function deleteAllProducts() {
  const res = await prisma.product.deleteMany({});
  bust(TAGS.products);
  return res;
}

/** Bulk-set the status of every product (e.g. publish/unpublish all at once). */
export async function setAllProductsStatus(status: ProductStatus) {
  const res = await prisma.product.updateMany({ data: { status } });
  bust(TAGS.products);
  return res;
}

/** Create or update a product keyed by slug — used by the CSV import. */
export async function upsertProductBySlug(input: ProductInput) {
  const data = toData(input);
  const res = await prisma.product.upsert({ where: { slug: input.slug }, update: data, create: data });
  bust(TAGS.products);
  return res;
}

// ---- CSV import / export ----

export const PRODUCT_CSV_HEADER = [
  "slug", "title", "team", "category", "categories", "kit", "season", "priceEur", "salePriceEur",
  "costEur", "sku", "status", "collection", "league", "imageUrl", "images", "stock", "stockBySize", "isNew", "sizes",
  "primary", "secondary", "number", "numberColor", "pattern", "description",
] as const;

/** Serialise per-size stock as "S:10|M:4|L:0". */
function stockBySizeToStr(sbs?: Record<string, number> | null): string {
  if (!sbs) return "";
  return Object.entries(sbs).map(([k, v]) => `${k}:${v}`).join("|");
}

/** One product as a CSV row (sizes joined by "|"; colourway flattened). */
export function productToCsvRow(j: Jersey): (string | number | boolean)[] {
  return [
    j.slug, j.title, j.team, j.category, (j.categories ?? []).join("|"), j.kit, j.season, j.priceEur, j.salePriceEur ?? "",
    j.costEur ?? "", j.sku ?? "", j.status ?? "active", j.collection ?? "", j.league ?? "", j.imageUrl ?? "",
    (j.images ?? []).join("|"), j.stock,
    stockBySizeToStr(j.stockBySize), j.isNew, j.sizes.join("|"),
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

/** Products with no photo at all (same rule as the admin "No photos" filter) — they fall back to the drawn shirt. */
export async function countWithoutPhoto() {
  await ensureSeeded();
  return prisma.product.count({ where: { images: { isEmpty: true }, OR: [{ imageUrl: null }, { imageUrl: "" }] } });
}
