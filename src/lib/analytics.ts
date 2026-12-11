import "server-only";
import { prisma } from "./prisma";
import { ensureSchema } from "./db-bootstrap";
import { orderTotalEur } from "@/data/catalog";
import { isUnpaid } from "./order-state";

/**
 * Derived reporting, computed live from the orders in the database. Nothing here
 * is fabricated. MONEY figures (revenue, AOV, per-customer / per-country value,
 * best-seller value) count only money actually received: paid-like orders
 * (PAID, PROCESSING, SHIPPED, DELIVERED), at the amount the customer really paid
 * — subtotal minus coupon discount plus shipping (`orderTotalEur`). Pending,
 * cancelled, refunded and DEMO orders never add to revenue. Order counts and the
 * status split still cover every real order so the admin sees what needs action.
 */

const PAID_LIKE = new Set(["PAID", "PROCESSING", "SHIPPED", "DELIVERED"]);

function isDemo(o: { notes?: string | null; orderNumber: string }): boolean {
  return o.notes === "DEMO" || o.orderNumber.startsWith("DEMO-");
}

/** True when the order represents money that actually came in. */
export function isPaidRevenue(o: { status: string; notes?: string | null; orderNumber: string }): boolean {
  return PAID_LIKE.has(o.status) && !isDemo(o);
}

/** What the customer really paid for an order, in euros (after coupon, incl. shipping). */
function paidOf(o: { subtotalEur: number; discountEur: number; shippingEur?: number | null }): number {
  return orderTotalEur(o);
}

/** Round to cents (avoids float noise like 30.900000000000002). */
function cents(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Share of an order's real payment attributed to each line: line value scaled by
 * (subtotal − discount) / subtotal, so a coupon lowers best-seller / team value
 * proportionally. Shipping is not attributed to products.
 */
function lineShare(o: { subtotalEur: number; discountEur: number }): number {
  if (o.subtotalEur <= 0) return 0;
  return Math.max(0, o.subtotalEur - o.discountEur) / o.subtotalEur;
}

type OrderWithItems = Awaited<ReturnType<typeof listAll>>[number];

async function listAll() {
  await ensureSchema();
  return prisma.order.findMany({ orderBy: { createdAt: "desc" }, include: { items: true } });
}

function unitsOf(o: OrderWithItems): number {
  return o.items.reduce((s, i) => s + i.quantity, 0);
}

export type OverviewStats = {
  /** Money received: paid orders only, after coupon, incl. shipping. */
  revenueEur: number;
  /** Number of paid (revenue) orders. */
  paidCount: number;
  /** Real orders (paid at some point), any later status; never unpaid checkouts. */
  orderCount: number;
  aovEur: number;
  /** Paid orders still to fulfil (PAID / PROCESSING). */
  pending: number;
  /** Unpaid checkouts (PENDING) — not orders; they get payment reminders. */
  unpaidCount: number;
  /** What those unpaid checkouts would be worth if paid. */
  unpaidValueEur: number;
  /** Unpaid checkouts started today (UTC day, = Lisbon in winter). */
  unpaidToday: number;
  unitsSold: number;
  statusCounts: { status: string; count: number }[];
  recent: OrderWithItems[];
  topItems: { label: string; units: number; valueEur: number }[];
};

export async function getOverviewStats(): Promise<OverviewStats> {
  const orders = await listAll();
  const paid = orders.filter(isPaidRevenue);
  const revenueEur = cents(paid.reduce((s, o) => s + paidOf(o), 0));
  // Unpaid checkouts are NOT orders: kept apart (Orders → Unpaid).
  const real = orders.filter((o) => !isUnpaid(o));
  const unpaid = orders.filter((o) => o.status === "PENDING" && !isDemo(o));
  const orderCount = real.filter((o) => !isDemo(o)).length;
  const unitsSold = paid.reduce((s, o) => s + unitsOf(o), 0);
  const pending = real.filter((o) => (o.status === "PAID" || o.status === "PROCESSING") && !isDemo(o)).length;

  const byStatus = new Map<string, number>();
  for (const o of real) byStatus.set(o.status, (byStatus.get(o.status) ?? 0) + 1);

  return {
    revenueEur,
    paidCount: paid.length,
    orderCount,
    aovEur: paid.length ? cents(revenueEur / paid.length) : 0,
    pending,
    unpaidCount: unpaid.length,
    unpaidValueEur: cents(unpaid.reduce((s, o) => s + paidOf(o), 0)),
    unpaidToday: unpaid.filter((o) => o.createdAt.toISOString().slice(0, 10) === new Date().toISOString().slice(0, 10)).length,
    unitsSold,
    statusCounts: [...byStatus.entries()].map(([status, count]) => ({ status, count })),
    recent: real.slice(0, 6),
    topItems: topItems(paid, 5),
  };
}

/** Cheap count of PAID orders still to fulfil (for the topbar bell). */
export async function countPendingOrders(): Promise<number> {
  try {
    return await prisma.order.count({
      where: { status: { in: ["PAID", "PROCESSING"] }, NOT: [{ notes: "DEMO" }, { orderNumber: { startsWith: "DEMO-" } }] },
    });
  } catch {
    return 0;
  }
}

export type DayPoint = { date: string; label: string; orders: number; valueEur: number };

/**
 * Orders placed and revenue received (paid orders, after coupon, incl. shipping)
 * per day for the last `days` days (real data; empty days
 * are zero-filled so the chart has a continuous axis). Dates are UTC day buckets.
 */
export async function getOrdersTimeseries(days = 14): Promise<DayPoint[]> {
  const orders = await prisma.order.findMany({
    where: {
      OR: [
        { createdAt: { gte: new Date(Date.now() - days * 86_400_000) } },
        { paidAt: { gte: new Date(Date.now() - days * 86_400_000) } },
      ],
    },
    select: {
      createdAt: true,
      paidAt: true,
      subtotalEur: true,
      discountEur: true,
      shippingEur: true,
      status: true,
      notes: true,
      orderNumber: true,
    },
  });
  const buckets = new Map<string, { orders: number; valueEur: number }>();
  const bump = (key: string, field: "orders" | "valueEur", by: number) => {
    const cur = buckets.get(key) ?? { orders: 0, valueEur: 0 };
    cur[field] += by;
    buckets.set(key, cur);
  };
  for (const o of orders) {
    if (isDemo(o)) continue;
    if (isUnpaid(o)) continue; // unpaid checkouts aren't orders
    bump((o.paidAt ?? o.createdAt).toISOString().slice(0, 10), "orders", 1);
    // Revenue lands on the day the money came in (paidAt), falling back to order date.
    if (isPaidRevenue(o)) bump((o.paidAt ?? o.createdAt).toISOString().slice(0, 10), "valueEur", paidOf(o));
  }
  const out: DayPoint[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86_400_000);
    const key = d.toISOString().slice(0, 10);
    const b = buckets.get(key) ?? { orders: 0, valueEur: 0 };
    out.push({
      date: key,
      label: d.toLocaleDateString("pt-PT", { day: "numeric", month: "short", timeZone: "UTC" }),
      orders: b.orders,
      valueEur: cents(b.valueEur),
    });
  }
  return out;
}

/** Best-selling jerseys (paid orders), grouped by team + kit + season; value net of coupon. */
function topItems(orders: OrderWithItems[], limit: number) {
  const map = new Map<string, { label: string; units: number; valueEur: number }>();
  for (const o of orders) {
    const share = lineShare(o);
    for (const i of o.items) {
      const label = `${i.team} · ${i.kit} · ${i.season}`;
      const cur = map.get(label) ?? { label, units: 0, valueEur: 0 };
      cur.units += i.quantity;
      cur.valueEur += i.priceEur * i.quantity * share;
      map.set(label, cur);
    }
  }
  return [...map.values()]
    .map((r) => ({ ...r, valueEur: cents(r.valueEur) }))
    .sort((a, b) => b.units - a.units)
    .slice(0, limit);
}

export type CustomerRow = {
  email: string;
  name: string;
  country: string;
  orders: number;
  totalValueEur: number;
  firstOrder: Date;
  lastOrder: Date;
};

/** Customers with at least one real order; `orders` / `totalValueEur` count paid orders only. */
export async function getCustomers(): Promise<CustomerRow[]> {
  // Only real orders: someone with just an unpaid checkout isn't a customer.
  const orders = (await listAll()).filter((o) => !isDemo(o) && !isUnpaid(o));
  const map = new Map<string, CustomerRow>();
  for (const o of orders) {
    const key = o.email.toLowerCase();
    const cur = map.get(key);
    if (!cur) {
      map.set(key, {
        email: o.email,
        name: `${o.firstName} ${o.lastName}`.trim(),
        country: o.country,
        orders: isPaidRevenue(o) ? 1 : 0,
        totalValueEur: isPaidRevenue(o) ? paidOf(o) : 0,
        firstOrder: o.createdAt,
        lastOrder: o.createdAt,
      });
    } else {
      if (isPaidRevenue(o)) {
        cur.orders += 1;
        cur.totalValueEur += paidOf(o);
      }
      if (o.createdAt < cur.firstOrder) cur.firstOrder = o.createdAt;
      if (o.createdAt > cur.lastOrder) cur.lastOrder = o.createdAt;
    }
  }
  return [...map.values()]
    .map((c) => ({ ...c, totalValueEur: cents(c.totalValueEur) }))
    .sort((a, b) => b.totalValueEur - a.totalValueEur);
}

export type Analytics = {
  /** Money received: paid orders only, after coupon, incl. shipping. */
  revenueEur: number;
  /** Paid (revenue) orders. */
  paidCount: number;
  /** All real (non-demo) orders placed, any status. */
  orderCount: number;
  unitsSold: number;
  aovEur: number;
  customers: number;
  topItems: { label: string; units: number; valueEur: number }[];
  byTeam: { label: string; units: number; valueEur: number }[];
  bySize: { label: string; units: number }[];
  byCountry: { label: string; orders: number; valueEur: number }[];
  byStatus: { status: string; count: number }[];
};

export async function getAnalytics(): Promise<Analytics> {
  // Unpaid checkouts are not orders — excluded from counts and the status split.
  const all = (await listAll()).filter((o) => !isDemo(o) && !isUnpaid(o));
  const paid = all.filter(isPaidRevenue);
  const revenueEur = cents(paid.reduce((s, o) => s + paidOf(o), 0));
  const unitsSold = paid.reduce((s, o) => s + unitsOf(o), 0);

  const team = new Map<string, { label: string; units: number; valueEur: number }>();
  const size = new Map<string, number>();
  const country = new Map<string, { label: string; orders: number; valueEur: number }>();
  const status = new Map<string, number>();

  for (const o of all) status.set(o.status, (status.get(o.status) ?? 0) + 1);

  for (const o of paid) {
    const c = country.get(o.country) ?? { label: o.country, orders: 0, valueEur: 0 };
    c.orders += 1;
    c.valueEur += paidOf(o);
    country.set(o.country, c);
    const share = lineShare(o);
    for (const i of o.items) {
      const t = team.get(i.team) ?? { label: i.team, units: 0, valueEur: 0 };
      t.units += i.quantity;
      t.valueEur += i.priceEur * i.quantity * share;
      team.set(i.team, t);
      size.set(i.size, (size.get(i.size) ?? 0) + i.quantity);
    }
  }

  const emails = new Set(paid.map((o) => o.email.toLowerCase()));

  return {
    revenueEur,
    paidCount: paid.length,
    orderCount: all.length,
    unitsSold,
    aovEur: paid.length ? cents(revenueEur / paid.length) : 0,
    customers: emails.size,
    topItems: topItems(paid, 8),
    byTeam: [...team.values()]
      .map((t) => ({ ...t, valueEur: cents(t.valueEur) }))
      .sort((a, b) => b.units - a.units)
      .slice(0, 10),
    bySize: [...size.entries()].map(([label, units]) => ({ label, units })).sort((a, b) => b.units - a.units),
    byCountry: [...country.values()]
      .map((c) => ({ ...c, valueEur: cents(c.valueEur) }))
      .sort((a, b) => b.valueEur - a.valueEur),
    byStatus: [...status.entries()].map(([status, count]) => ({ status, count })),
  };
}
