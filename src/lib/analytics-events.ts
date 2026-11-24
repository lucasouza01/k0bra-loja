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

export type LiveDashboard = {
  visitorsNow: number;
  sessionsToday: number;
  ordersToday: number;
  salesTodayEur: number;
  behavior: { activeCarts: number; checkingOut: number; purchasedToday: number };
  byCountry: { country: string; sessions: number }[];
  newVsReturning: { newC: number; returning: number };
  hourly: { hour: number; sessions: number }[];
  liveLocations: { country: string; count: number }[];
};

const EMPTY_DASH: LiveDashboard = {
  visitorsNow: 0,
  sessionsToday: 0,
  ordersToday: 0,
  salesTodayEur: 0,
  behavior: { activeCarts: 0, checkingOut: 0, purchasedToday: 0 },
  byCountry: [],
  newVsReturning: { newC: 0, returning: 0 },
  hourly: [],
  liveLocations: [],
};

/** Everything the Shopify-style "Live View" needs, in one call. Resilient: any
 *  failure (e.g. a brand-new table) yields zeros rather than throwing. */
export async function getLiveDashboard(): Promise<LiveDashboard> {
  try {
    await ensureSchema();
    const dayStart = new Date();
    dayStart.setUTCHours(0, 0, 0, 0);

    type RecentRow = {
      sessionId: string;
      lastSeen: Date;
      lastPath: string | null;
      hasCart: boolean;
      hasPurchase: boolean;
      country: string | null;
    };

    const [recent, sToday, byCountry, nvr, hourly, ordersToday, paidOrders] = await Promise.all([
      prisma.$queryRaw<RecentRow[]>`
        SELECT "sessionId",
               max("createdAt") AS "lastSeen",
               (array_agg(path ORDER BY "createdAt" DESC))[1] AS "lastPath",
               bool_or(type = 'add_to_cart') AS "hasCart",
               bool_or(type = 'purchase') AS "hasPurchase",
               (array_agg(country ORDER BY "createdAt" DESC) FILTER (WHERE country IS NOT NULL))[1] AS country
        FROM "AnalyticsEvent"
        WHERE "createdAt" >= now() - interval '30 minutes'
        GROUP BY "sessionId"`,
      prisma.$queryRaw<{ c: number }[]>`SELECT count(distinct "sessionId")::int AS c FROM "AnalyticsEvent" WHERE "createdAt" >= ${dayStart}`,
      prisma.$queryRaw<{ country: string; sessions: number }[]>`
        SELECT coalesce(nullif(country, ''), '—') AS country, count(distinct "sessionId")::int AS sessions
        FROM "AnalyticsEvent" WHERE "createdAt" >= ${dayStart} GROUP BY 1 ORDER BY sessions DESC LIMIT 8`,
      prisma.$queryRaw<{ returning: number; total: number }[]>`
        WITH today AS (SELECT distinct "sessionId" FROM "AnalyticsEvent" WHERE "createdAt" >= ${dayStart})
        SELECT count(*) filter (where exists (
                 SELECT 1 FROM "AnalyticsEvent" e WHERE e."sessionId" = today."sessionId" AND e."createdAt" < ${dayStart}
               ))::int AS returning,
               count(*)::int AS total
        FROM today`,
      prisma.$queryRaw<{ hour: number; sessions: number }[]>`
        SELECT extract(hour from "createdAt")::int AS hour, count(distinct "sessionId")::int AS sessions
        FROM "AnalyticsEvent" WHERE "createdAt" >= ${dayStart} GROUP BY 1 ORDER BY 1`,
      prisma.order.count({ where: { createdAt: { gte: dayStart } } }),
      prisma.order.findMany({ where: { status: "PAID", createdAt: { gte: dayStart } }, select: { subtotalEur: true, discountEur: true } }),
    ]);

    const now = Date.now();
    const live = recent.filter((r) => now - new Date(r.lastSeen).getTime() <= 5 * 60 * 1000);
    const atCheckout = (p: string | null) => !!p && p.startsWith("/checkout") && !p.startsWith("/checkout/complete");
    const checkingOut = live.filter((r) => atCheckout(r.lastPath)).length;
    const activeCarts = live.filter((r) => r.hasCart && !r.hasPurchase && !atCheckout(r.lastPath)).length;

    const locMap = new Map<string, number>();
    for (const r of live) {
      const c = r.country || "??";
      locMap.set(c, (locMap.get(c) ?? 0) + 1);
    }
    const liveLocations = [...locMap.entries()]
      .map(([country, count]) => ({ country, count }))
      .sort((a, b) => b.count - a.count);

    const salesTodayEur = paidOrders.reduce((s, o) => s + Math.max(0, o.subtotalEur - o.discountEur), 0);
    const total = nvr[0]?.total ?? 0;
    const returning = nvr[0]?.returning ?? 0;

    return {
      visitorsNow: live.length,
      sessionsToday: sToday[0]?.c ?? 0,
      ordersToday,
      salesTodayEur,
      behavior: { activeCarts, checkingOut, purchasedToday: paidOrders.length },
      byCountry,
      newVsReturning: { newC: Math.max(0, total - returning), returning },
      hourly,
      liveLocations,
    };
  } catch {
    return EMPTY_DASH;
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
