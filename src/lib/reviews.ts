import "server-only";
import type { Review } from "@prisma/client";
import { prisma } from "./prisma";
import { ensureSchema } from "./db-bootstrap";
import { getActiveProducts } from "./products";
import { getSetting, setSettings } from "./settings";
import { REVIEWS as SEED_REVIEWS } from "@/data/reviews";
import type { Jersey } from "@/data/catalog";

/** Normalise a product name for matching: lowercase, strip accents, collapse spaces. */
function norm(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export type ReviewView = Review & { product: Jersey };

let readyPromise: Promise<void> | null = null;
/** Ensure the table exists and, once, remove the old placeholder/example
 * reviews — a live store never shows fabricated reviews. Real reviews are added
 * by the owner in Admin → Reviews, and the gallery stays hidden until there are
 * any. */
async function ensureReviews() {
  if (!readyPromise) {
    readyPromise = (async () => {
      await ensureSchema();
      if (!(await getSetting("reviewsExamplesCleared"))) {
        try {
          await prisma.review.deleteMany({ where: { text: { in: SEED_REVIEWS.map((r) => r.text) } } });
        } catch {
          /* best-effort cleanup */
        }
        await setSettings({ reviewsExamplesCleared: "1" });
      }
    })().catch((e) => {
      readyPromise = null;
      throw e;
    });
  }
  return readyPromise;
}

/**
 * Published reviews matched (by normalised name) to a live catalogue product,
 * so each card can show the product's own photo/graphic and link to it. Reviews
 * that are inactive, or whose product is no longer in the catalogue, are not
 * shown — nothing is shown for a product we don't actually sell.
 */
export async function getReviews(limit = 12): Promise<ReviewView[]> {
  await ensureReviews();
  const [rows, products] = await Promise.all([
    prisma.review.findMany({ where: { active: true }, orderBy: [{ order: "asc" }, { createdAt: "desc" }] }),
    getActiveProducts(),
  ]);

  const byName = new Map<string, Jersey>();
  for (const p of products) {
    const key = norm(p.title);
    if (!byName.has(key)) byName.set(key, p);
    const tkey = norm(p.team);
    if (!byName.has(tkey)) byName.set(tkey, p);
  }

  const out: ReviewView[] = [];
  for (const r of rows) {
    const product = byName.get(norm(r.productName));
    if (product) out.push({ ...r, product });
    if (out.length >= limit) break;
  }
  return out;
}

/**
 * Published reviews for a single product (matched by normalised name to the
 * product's title or team). Used on the product detail page.
 */
export async function getReviewsForProduct(product: Jersey, limit = 12): Promise<ReviewView[]> {
  await ensureReviews();
  const rows = await prisma.review.findMany({
    where: { active: true },
    orderBy: [{ order: "asc" }, { createdAt: "desc" }],
  });
  const keys = new Set([norm(product.title), norm(product.team)]);
  const out: ReviewView[] = [];
  for (const r of rows) {
    if (keys.has(norm(r.productName))) out.push({ ...r, product });
    if (out.length >= limit) break;
  }
  return out;
}

/** Average rating across the shown reviews, rounded to one decimal (0 when none). */
export function averageRating(reviews: ReviewView[]): number {
  if (reviews.length === 0) return 0;
  return Math.round((reviews.reduce((s, r) => s + r.rating, 0) / reviews.length) * 10) / 10;
}

// ---- Admin management ----

export async function listReviews(): Promise<Review[]> {
  await ensureReviews();
  return prisma.review.findMany({ orderBy: [{ order: "asc" }, { createdAt: "desc" }] });
}

export async function createReview(input: {
  productName: string;
  author: string;
  rating: number;
  title?: string | null;
  text: string;
  imageUrl?: string | null;
  orderNumber?: string | null;
  active: boolean;
}) {
  await ensureReviews();
  const rating = Math.max(1, Math.min(5, Math.round(input.rating)));
  const last = await prisma.review.aggregate({ _max: { order: true } });
  return prisma.review.create({
    data: {
      productName: input.productName.trim(),
      author: input.author.trim(),
      rating,
      title: input.title?.trim() || null,
      text: input.text.trim(),
      imageUrl: input.imageUrl?.trim() || null,
      orderNumber: input.orderNumber ?? null,
      active: input.active,
      order: (last._max.order ?? 0) + 1,
    },
  });
}

/**
 * Edit a review. A review a customer wrote (orderNumber set) keeps their own
 * words, author and stars — only the product it's matched to and the photo
 * can change.
 */
export async function updateReview(
  id: string,
  input: { productName: string; author: string; rating: number; title?: string | null; text: string; imageUrl?: string | null },
) {
  await ensureReviews();
  const current = await prisma.review.findUnique({ where: { id }, select: { orderNumber: true } });
  if (!current) return null;
  const base = { productName: input.productName.trim(), imageUrl: input.imageUrl?.trim() || null };
  if (current.orderNumber) return prisma.review.update({ where: { id }, data: base });
  return prisma.review.update({
    where: { id },
    data: {
      ...base,
      author: input.author.trim(),
      rating: Math.max(1, Math.min(5, Math.round(input.rating))),
      title: input.title?.trim() || null,
      text: input.text.trim(),
    },
  });
}

export async function setReviewActive(id: string, active: boolean) {
  await ensureReviews();
  return prisma.review.update({ where: { id }, data: { active } });
}

export async function deleteReview(id: string) {
  await ensureReviews();
  return prisma.review.delete({ where: { id } });
}
