"use server";

import { prisma } from "@/lib/prisma";
import { createReview } from "@/lib/reviews";
import { reviewableNames, verifyReviewLink } from "@/lib/review-link";

export type ReviewResult = { ok: true } | { ok: false; error: "generic" | "short" | "consent" | "limit" };

/**
 * A customer review from the signed link in the review email. Saved HIDDEN —
 * the owner reads and publishes it in Admin → Reviews. Never edited by us.
 */
export async function submitReviewAction(input: {
  order: string;
  token: string;
  productName: string;
  rating: number;
  author: string;
  text: string;
  consent: boolean;
}): Promise<ReviewResult> {
  try {
    if (!verifyReviewLink(input.order, input.token)) return { ok: false, error: "generic" };
    const names = await reviewableNames(input.order);
    if (!names || !names.includes(input.productName)) return { ok: false, error: "generic" };
    if (!input.consent) return { ok: false, error: "consent" };
    const text = String(input.text ?? "").trim().slice(0, 1000);
    const author = String(input.author ?? "").trim().slice(0, 40);
    if (text.length < 10 || author.length < 1) return { ok: false, error: "short" };
    const rating = Math.max(1, Math.min(5, Math.round(Number(input.rating) || 0)));
    const existing = await prisma.review.findMany({ where: { orderNumber: input.order }, select: { productName: true } });
    if (existing.length >= names.length || existing.some((r) => r.productName === input.productName)) {
      return { ok: false, error: "limit" };
    }
    await createReview({ productName: input.productName, author, rating, text, orderNumber: input.order, active: false });
    return { ok: true };
  } catch {
    return { ok: false, error: "generic" };
  }
}
