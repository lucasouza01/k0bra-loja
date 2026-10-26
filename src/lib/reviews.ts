import "server-only";
import { getActiveProducts } from "./products";
import { REVIEWS, type Review } from "@/data/reviews";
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

/**
 * Example reviews matched (by normalised name) to a live catalogue product, so
 * each card can show the product's own photo/graphic and link to it. Reviews
 * whose product is no longer in the catalogue are dropped — nothing is shown
 * for a product we don't actually sell.
 */
export async function getReviews(limit = 12): Promise<ReviewView[]> {
  const products = await getActiveProducts();
  const byName = new Map<string, Jersey>();
  for (const p of products) {
    const key = norm(p.title);
    if (!byName.has(key)) byName.set(key, p);
    const tkey = norm(p.team);
    if (!byName.has(tkey)) byName.set(tkey, p);
  }

  const out: ReviewView[] = [];
  for (const r of REVIEWS) {
    const product = byName.get(norm(r.productName));
    if (product) out.push({ ...r, product });
    if (out.length >= limit) break;
  }
  return out;
}

/** Average rating across the shown reviews, rounded to one decimal (0 when none). */
export function averageRating(reviews: ReviewView[]): number {
  if (reviews.length === 0) return 0;
  return Math.round((reviews.reduce((s, r) => s + r.rating, 0) / reviews.length) * 10) / 10;
}
