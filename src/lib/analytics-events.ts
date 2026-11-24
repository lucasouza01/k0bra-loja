import "server-only";
import { prisma } from "./prisma";
import { ensureSchema } from "./db-bootstrap";

const TYPES = new Set(["page_view", "add_to_cart", "purchase", "heartbeat"]);
const clip = (v: unknown, n: number) => (typeof v === "string" ? v.slice(0, n) : null);

/** Record one storefront event. Best-effort — callers must not fail on error. */
export async function recordEvent(input: {
  sessionId?: unknown;
  type?: unknown;
  path?: unknown;
  referrer?: unknown;
  source?: unknown;
  medium?: unknown;
  campaign?: unknown;
  country?: unknown;
  value?: unknown;
  ref?: unknown;
}): Promise<void> {
  const type = typeof input.type === "string" ? input.type : "";
  const sessionId = clip(input.sessionId, 64);
  if (!sessionId || !TYPES.has(type)) return; // ignore junk
  await ensureSchema();
  const value = typeof input.value === "number" && Number.isFinite(input.value) ? Math.round(input.value) : null;
  await prisma.analyticsEvent.create({
    data: {
      sessionId,
      type,
      path: clip(input.path, 300),
      referrer: clip(input.referrer, 200),
      source: clip(input.source, 80),
      medium: clip(input.medium, 80),
      campaign: clip(input.campaign, 120),
      country: clip(input.country, 8),
      value,
      ref: clip(input.ref, 60),
    },
  });
}

export type Funnel = {
  visitors: number;
  product: number;
  cart: number;
  checkout: number;
  purchase: number;
};

/** Distinct sessions reaching each funnel stage within the last `days`. */
export async function getFunnel(days = 30): Promise<Funnel> {
  try {
    await ensureSchema();
    const since = new Date(Date.now() - days * 86_400_000);
    const rows = await prisma.$queryRaw<Funnel[]>`
      SELECT
        count(distinct "sessionId")::int AS visitors,
        count(distinct "sessionId") filter (where path like '/product/%')::int AS product,
        count(distinct "sessionId") filter (where type = 'add_to_cart')::int AS cart,
        count(distinct "sessionId") filter (where path like '/checkout%' and path not like '/checkout/complete%')::int AS checkout,
        count(distinct "sessionId") filter (where type = 'purchase')::int AS purchase
      FROM "AnalyticsEvent"
      WHERE "createdAt" >= ${since}
    `;
    return rows[0] ?? { visitors: 0, product: 0, cart: 0, checkout: 0, purchase: 0 };
  } catch {
    return { visitors: 0, product: 0, cart: 0, checkout: 0, purchase: 0 };
  }
}

export type SourceRow = { source: string; sessions: number; purchases: number };

/** Traffic broken down by first-touch source within the last `days`. */
export async function getSources(days = 30): Promise<SourceRow[]> {
  try {
    await ensureSchema();
    const since = new Date(Date.now() - days * 86_400_000);
    return await prisma.$queryRaw<SourceRow[]>`
      SELECT coalesce(nullif("source", ''), 'direct') AS source,
             count(distinct "sessionId")::int AS sessions,
             count(distinct "sessionId") filter (where type = 'purchase')::int AS purchases
      FROM "AnalyticsEvent"
      WHERE "createdAt" >= ${since}
      GROUP BY 1
      ORDER BY sessions DESC
      LIMIT 12
    `;
  } catch {
    return [];
  }
}

export type LiveRow = { sessionId: string; path: string | null; lastSeen: Date };

/** Sessions active in the last 5 minutes (who is on the site right now). */
export async function getLiveVisitors(): Promise<LiveRow[]> {
  try {
    await ensureSchema();
    return await prisma.$queryRaw<LiveRow[]>`
      SELECT "sessionId",
             (array_agg(path ORDER BY "createdAt" DESC))[1] AS path,
             max("createdAt") AS "lastSeen"
      FROM "AnalyticsEvent"
      WHERE "createdAt" >= now() - interval '5 minutes'
      GROUP BY "sessionId"
      ORDER BY "lastSeen" DESC
      LIMIT 50
    `;
  } catch {
    return [];
  }
}
