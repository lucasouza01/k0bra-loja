"use server";

import { getRecommendations, type RecommendResult } from "@/lib/recommend";

/** Product recommendations: smart engine, optionally re-ranked by Claude. */
export async function recommendAction(productId: string): Promise<RecommendResult> {
  return getRecommendations(productId, 5);
}
