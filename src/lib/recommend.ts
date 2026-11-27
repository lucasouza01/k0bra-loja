import "server-only";
import { prisma } from "./prisma";
import { getActiveProducts, getProductById } from "./products";
import { rankSimilar, describeForAi } from "./similarity";
import { askJson, aiConfigured } from "./claude";
import type { Jersey } from "@/data/catalog";

export type Recommendation = { product: Jersey; reason: string | null };
export type RecommendResult = { source: "ai" | "related"; items: Recommendation[] };

/**
 * "Recommended for You" on the product page.
 *
 * 1. The deterministic engine (`similarity.ts`) ranks the whole catalogue for
 *    the shirt being viewed — same team, same world (nations / league), same
 *    era, matching jacket, iconic kits, real sales — and keeps a diversified
 *    shortlist. This alone already gives sensible picks, with or without AI.
 * 2. When ANTHROPIC_API_KEY is set, Claude re-ranks that shortlist (it never
 *    sees products outside it, so it can't pick something absurd) and gives a
 *    short reason per pick. Results are cached per product for a few hours so
 *    page views don't each pay for a call.
 *
 * `source` is "ai" only when Claude actually chose the items; otherwise
 * "related" — the UI never claims AI it didn't use.
 */

const SHORTLIST = 16;
const CACHE_MS = 6 * 60 * 60 * 1000; // 6 h
const cache = new Map<string, { at: number; ids: string[]; reasons: (string | null)[] }>();

async function salesByProduct(): Promise<Map<string, number>> {
  try {
    const rows = await prisma.orderItem.groupBy({
      by: ["productId"],
      where: { order: { status: { in: ["PAID", "PROCESSING", "SHIPPED", "DELIVERED"] } } },
      _sum: { quantity: true },
    });
    const map = new Map<string, number>();
    for (const r of rows) if (r.productId) map.set(r.productId, r._sum.quantity ?? 0);
    return map;
  } catch {
    return new Map();
  }
}

type AiPicks = { picks: { i: number; reason: string }[] };

const AI_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["picks"],
  properties: {
    picks: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["i", "reason"],
        properties: {
          i: { type: "integer" },
          reason: { type: "string" },
        },
      },
    },
  },
};

const SYSTEM =
  "You are the merchandiser of a football-shirt store. A customer is looking at one shirt; " +
  "choose from the candidate list the items they are most likely to ALSO want, the way a fan " +
  "thinks: other seasons of the same team, rivals or neighbours from the same era and " +
  "competition (e.g. other national teams from the same World Cup / Euro), the matching jacket, " +
  "or the legendary kits of that period. Prefer variety across teams over five shirts of one " +
  "club. Never pick an item that has no real connection to the viewed shirt. Reasons are for the " +
  "customer: max 8 words, plain English, no hype, no claims about stock, licensing or authenticity.";

/** Engine picks, optionally re-ranked by Claude. */
export async function getRecommendations(productId: string, count = 5): Promise<RecommendResult> {
  const product = await getProductById(productId);
  if (!product) return { source: "related", items: [] };

  const [all, sales] = await Promise.all([getActiveProducts(), salesByProduct()]);
  const shortlist = rankSimilar(product, all, { limit: SHORTLIST, perTeam: 3, sales });
  // The engine's own answer: top `count` with at most 2 per team.
  const engine = rankSimilar(product, all, { limit: count, perTeam: 2, sales });
  const related: RecommendResult = {
    source: "related",
    items: engine.map((s) => ({ product: s.product, reason: null })),
  };

  if (!aiConfigured() || shortlist.length <= count) return related;

  const byId = new Map(all.map((p) => [p.id, p]));
  const hit = cache.get(productId);
  if (hit && Date.now() - hit.at < CACHE_MS) {
    const items = hit.ids
      .map((id, k) => ({ product: byId.get(id), reason: hit.reasons[k] }))
      .filter((r): r is Recommendation => !!r.product);
    if (items.length === count) return { source: "ai", items };
  }

  const list = shortlist.map((s, i) => `${i}. ${describeForAi(s.product)}`).join("\n");
  const res = await askJson<AiPicks>({
    system: SYSTEM,
    prompt:
      `The customer is viewing: ${describeForAi(product)}\n\n` +
      `Candidates (already filtered to plausible matches, best first by our rules):\n${list}\n\n` +
      `Pick exactly ${count} different candidates, best first. Return {"picks":[{"i":<index>,"reason":"..."}]}.`,
    schema: AI_SCHEMA,
    effort: "low",
    maxTokens: 2000,
  });

  const seen = new Set<string>();
  const items: Recommendation[] = [];
  for (const pick of res?.picks ?? []) {
    const s = Number.isInteger(pick.i) ? shortlist[pick.i] : undefined;
    if (!s || seen.has(s.product.id)) continue;
    seen.add(s.product.id);
    items.push({ product: s.product, reason: pick.reason?.trim().slice(0, 80) || null });
    if (items.length === count) break;
  }
  if (items.length < count) return related; // AI failed or was incomplete → engine

  cache.set(productId, { at: Date.now(), ids: items.map((r) => r.product.id), reasons: items.map((r) => r.reason) });
  return { source: "ai", items };
}
