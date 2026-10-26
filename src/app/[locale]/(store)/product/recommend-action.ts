"use server";

import { getRecommendations, type RecommendResult } from "@/lib/recommend";

/** Fetch AI (Claude Opus 4.8) product recommendations for a product. */
export async function recommendAction(productId: string): Promise<RecommendResult> {
  return getRecommendations(productId, 5);
}
