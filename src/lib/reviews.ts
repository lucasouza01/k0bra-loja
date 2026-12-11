import "server-only";
import type { Review } from "@prisma/client";
import { prisma } from "./prisma";
import { ensureSchema } from "./db-bootstrap";
import { getActiveProducts } from "./products";
import { getSetting, setSettings } from "./settings";
import { REVIEWS as SEED_REVIEWS } from "@/data/reviews";
import { toSlug, type Jersey } from "@/data/catalog";

/** Normalise a product name for matching: lowercase, strip accents, collapse spaces. */
function norm(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** A published review, with the catalogue products it talks about (a review
 * can name several shirts). `product` is the first one found; names that match
 * nothing still show, just without a link / quick add. */
export type ReviewView = Review & { product: Jersey | null; products: Jersey[]; names: string[]; unmatched: string[] };

/** Every product name a review was given (first + extras), trimmed, no repeats. */
export function reviewNames(r: { productName: string; moreProducts?: string[] | null }): string[] {
  const out: string[] = [];
  for (const n of [r.productName, ...(r.moreProducts ?? [])]) {
    const t = (n ?? "").trim();
    if (t && !out.some((o) => norm(o) === norm(t))) out.push(t);
  }
  return out;
}

/** Clean a list of typed names: trimmed, blanks and repeats dropped, max 8. */
function cleanNames(names: string[]): { productName: string; moreProducts: string[] } {
  const list = reviewNames({ productName: "", moreProducts: names }).slice(0, 8);
  return { productName: list[0] ?? "", moreProducts: list.slice(1) };
}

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
 * Find the product a review talks about: exact title/team, then the slug, then
 * the closest title that contains the typed name (or is contained by it).
 */
export function matcher(products: Jersey[]) {
  const exact = new Map<string, Jersey>();
  const bySlug = new Map<string, Jersey>();
  for (const p of products) {
    for (const k of [norm(p.title), norm(p.team)]) if (!exact.has(k)) exact.set(k, p);
    bySlug.set(p.slug, p);
  }
  const titles = products.map((p) => ({ p, t: norm(p.title) }));
  return (name: string): Jersey | null => {
    const n = norm(name);
    if (!n) return null;
    const hit = exact.get(n) ?? bySlug.get(toSlug(name)) ?? bySlug.get(name.trim().split("/").pop() ?? "");
    if (hit) return hit;
    if (n.length < 4) return null;
    let best: { p: Jersey; d: number } | null = null;
    for (const { p, t } of titles) {
      if (t.includes(n) || n.includes(t)) {
        const d = Math.abs(t.length - n.length);
        if (!best || d < best.d) best = { p, d };
      }
    }
    return best?.p ?? null;
  };
}

async function published(): Promise<ReviewView[]> {
  await ensureReviews();
  const [rows, products] = await Promise.all([
    prisma.review.findMany({ where: { active: true }, orderBy: [{ order: "asc" }, { createdAt: "desc" }] }),
    getActiveProducts(),
  ]);
  const find = matcher(products);
  return rows.map((r) => {
    const names = reviewNames(r);
    const found: Jersey[] = [];
    const unmatched: string[] = [];
    for (const n of names) {
      const p = find(n);
      if (!p) unmatched.push(n);
      else if (!found.some((f) => f.id === p.id)) found.push(p);
    }
    return { ...r, names, unmatched, products: found, product: found[0] ?? null };
  });
}

/** Published reviews (newest first by the admin order). Every published review
 * shows — matched to a product when its name is found. */
export async function getReviews(limit = 12): Promise<ReviewView[]> {
  return (await published()).slice(0, limit);
}

/**
 * Reviews for the product page: this product's own reviews (same product, or
 * the same team) first, then the store's other reviews to fill the rail.
 */
export async function getReviewsForProduct(
  product: Jersey,
  limit = 12,
): Promise<{ own: ReviewView[]; others: ReviewView[] }> {
  const all = await published();
  const team = norm(product.team);
  const own = all.filter((r) => r.products.some((p) => p.id === product.id) || r.names.some((n) => norm(n) === team));
  const others = all.filter((r) => !own.includes(r));
  return { own: own.slice(0, limit), others: others.slice(0, Math.max(0, limit - own.length)) };
}

/** Average rating across the shown reviews, rounded to one decimal (0 when none). */
export function averageRating(reviews: ReviewView[]): number {
  if (reviews.length === 0) return 0;
  return Math.round((reviews.reduce((s, r) => s + r.rating, 0) / reviews.length) * 10) / 10;
}

// ---- Admin management ----

/** Customer reviews (from the signed link in the review email) still waiting to be published. */
export async function countReviewsToPublish(): Promise<number> {
  await ensureReviews();
  return prisma.review.count({ where: { active: false, orderNumber: { not: null } } });
}

export async function listReviews(): Promise<Review[]> {
  await ensureReviews();
  return prisma.review.findMany({ orderBy: [{ order: "asc" }, { createdAt: "desc" }] });
}

export async function createReview(input: {
  productName?: string;
  productNames?: string[];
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
      ...cleanNames(input.productNames ?? [input.productName ?? ""]),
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
  input: { productNames: string[]; author: string; rating: number; title?: string | null; text: string; imageUrl?: string | null },
) {
  await ensureReviews();
  const current = await prisma.review.findUnique({ where: { id }, select: { orderNumber: true } });
  if (!current) return null;
  const base = { ...cleanNames(input.productNames), imageUrl: input.imageUrl?.trim() || null };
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
