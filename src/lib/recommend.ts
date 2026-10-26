import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { getActiveProducts, getProductById, getRelatedProducts } from "./products";
import { collectionOf } from "./collections";
import { effectivePrice, type Jersey } from "@/data/catalog";

export type Recommendation = { product: Jersey; reason: string | null };
export type RecommendResult = { source: "ai" | "related"; items: Recommendation[] };

/** Model requested for the recommender. */
const MODEL = "claude-opus-4-8";

/**
 * AI product recommendations. When ANTHROPIC_API_KEY is set, Claude Opus 4.8
 * picks the `count` most complementary items from same-category candidates (to
 * encourage a larger cart) and gives a one-line reason. With no key, or on any
 * error, it falls back to the deterministic category match — and reports
 * source: "related" so the UI never claims AI it didn't use.
 */
export async function getRecommendations(productId: string, count = 2): Promise<RecommendResult> {
  const product = await getProductById(productId);
  if (!product) return { source: "related", items: [] };

  // Candidate pool: same category first (the active item's category tags),
  // then same collection, then fill from the rest — all active, excluding self.
  const all = (await getActiveProducts()).filter((p) => p.id !== productId);
  const sameCat = all.filter((p) => p.category === product.category);
  const sameColl = all.filter((p) => collectionOf(p) === collectionOf(product) && p.category !== product.category);
  const pool = [...sameCat, ...sameColl, ...all].filter((p, i, arr) => arr.findIndex((q) => q.id === p.id) === i).slice(0, 30);

  const fallback = async (): Promise<RecommendResult> => ({
    source: "related",
    items: (await getRelatedProducts(product, count)).map((p) => ({ product: p, reason: null })),
  });

  if (!process.env.ANTHROPIC_API_KEY || pool.length === 0) return fallback();

  try {
    const client = new Anthropic();
    const list = pool
      .map((p, i) => `${i}. ${p.title} — category: ${p.category}; collection: ${collectionOf(p)}; €${effectivePrice(p)}`)
      .join("\n");

    const response = await client.messages.create({
      model: MODEL,
      max_tokens: 600,
      system:
        "You are a merchandising assistant for a football-shirt store. From a candidate list, choose the items that best complement the product the customer is viewing — matching era, league, nation or style — to encourage a larger basket. Reply with ONLY a JSON object, no prose.",
      messages: [
        {
          role: "user",
          content:
            `The customer is viewing: "${product.title}" (category: ${product.category}; collection: ${collectionOf(product)}).\n\n` +
            `Candidates (index. name — tags):\n${list}\n\n` +
            `Pick exactly ${count} complementary candidates. Respond as JSON: ` +
            `{"picks":[{"i":<index>,"reason":"<max 8 words why it pairs well>"}]}.`,
        },
      ],
    });

    const text = response.content.find((b) => b.type === "text")?.text ?? "";
    const json = text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1);
    const parsed = JSON.parse(json) as { picks?: { i: number; reason?: string }[] };
    const picks = (parsed.picks ?? [])
      .filter((p) => Number.isInteger(p.i) && p.i >= 0 && p.i < pool.length)
      .slice(0, count);

    const items: Recommendation[] = [];
    const seen = new Set<string>();
    for (const pick of picks) {
      const p = pool[pick.i];
      if (!p || seen.has(p.id)) continue;
      seen.add(p.id);
      items.push({ product: p, reason: (pick.reason ?? "").trim() || null });
    }
    if (items.length === 0) return fallback();
    return { source: "ai", items };
  } catch {
    return fallback();
  }
}
