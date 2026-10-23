import "server-only";
import { Prisma, type Product } from "@prisma/client";
import { prisma } from "./prisma";
import type { CategoryId, Colorway, Jersey, Kit } from "@/data/catalog";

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
  const rows = await prisma.product.findMany({ orderBy: ORDER });
  return rows.map(mapProduct);
}

export async function getProductBySlug(slug: string): Promise<Jersey | null> {
  const p = await prisma.product.findUnique({ where: { slug } });
  return p ? mapProduct(p) : null;
}

export async function getProductById(id: string): Promise<Jersey | null> {
  const p = await prisma.product.findUnique({ where: { id } });
  return p ? mapProduct(p) : null;
}

export async function getProductsForListing(slug: string): Promise<Jersey[]> {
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
  return prisma.product.count();
}

export async function countLowStock(threshold = 12) {
  return prisma.product.count({ where: { stock: { lte: threshold } } });
}
