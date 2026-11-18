import "server-only";
import { prisma } from "./prisma";
import { ensureSchema } from "./db-bootstrap";

/**
 * Derived reporting, computed live from the orders in the database. Nothing here
 * is fabricated: every figure is an aggregate of real placed orders. Because the
 * store processes no payments, monetary totals are the VALUE of placed orders
 * (unpaid), never "received revenue" — the UI labels them accordingly.
 */

type OrderWithItems = Awaited<ReturnType<typeof listAll>>[number];

async function listAll() {
  await ensureSchema();
  return prisma.order.findMany({ orderBy: { createdAt: "desc" }, include: { items: true } });
}

function unitsOf(o: OrderWithItems): number {
  return o.items.reduce((s, i) => s + i.quantity, 0);
}

export type OverviewStats = {
  orderValueEur: number;
  orderCount: number;
  aovEur: number;
  pending: number;
  unitsSold: number;
  statusCounts: { status: string; count: number }[];
  recent: OrderWithItems[];
  topItems: { label: string; units: number; valueEur: number }[];
};

export async function getOverviewStats(): Promise<OverviewStats> {
  const orders = await listAll();
  const orderValueEur = orders.reduce((s, o) => s + o.subtotalEur, 0);
  const orderCount = orders.length;
  const unitsSold = orders.reduce((s, o) => s + unitsOf(o), 0);
  const pending = orders.filter((o) => o.status === "PENDING").length;

  const byStatus = new Map<string, number>();
  for (const o of orders) byStatus.set(o.status, (byStatus.get(o.status) ?? 0) + 1);

  return {
    orderValueEur,
    orderCount,
    aovEur: orderCount ? Math.round(orderValueEur / orderCount) : 0,
    pending,
    unitsSold,
    statusCounts: [...byStatus.entries()].map(([status, count]) => ({ status, count })),
    recent: orders.slice(0, 6),
    topItems: topItems(orders, 5),
  };
}

/** Cheap count of orders still awaiting processing (for the topbar bell). */
export async function countPendingOrders(): Promise<number> {
  try {
    return await prisma.order.count({ where: { status: "PENDING" } });
  } catch {
    return 0;
  }
}

export type DayPoint = { date: string; label: string; orders: number; valueEur: number };

/**
 * Orders and order value per day for the last `days` days (real data; empty days
 * are zero-filled so the chart has a continuous axis). Dates are UTC day buckets.
 */
export async function getOrdersTimeseries(days = 14): Promise<DayPoint[]> {
  const orders = await prisma.order.findMany({
    where: { createdAt: { gte: new Date(Date.now() - days * 86_400_000) } },
    select: { createdAt: true, subtotalEur: true },
  });
  const buckets = new Map<string, { orders: number; valueEur: number }>();
  for (const o of orders) {
    const key = o.createdAt.toISOString().slice(0, 10);
    const cur = buckets.get(key) ?? { orders: 0, valueEur: 0 };
    cur.orders += 1;
    cur.valueEur += o.subtotalEur;
    buckets.set(key, cur);
  }
  const out: DayPoint[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86_400_000);
    const key = d.toISOString().slice(0, 10);
    const b = buckets.get(key) ?? { orders: 0, valueEur: 0 };
    out.push({
      date: key,
      label: d.toLocaleDateString("en", { day: "numeric", month: "short" }),
      orders: b.orders,
      valueEur: b.valueEur,
    });
  }
  return out;
}

/** Best-selling jerseys, grouped by team + kit + season. */
function topItems(orders: OrderWithItems[], limit: number) {
  const map = new Map<string, { label: string; units: number; valueEur: number }>();
  for (const o of orders) {
    for (const i of o.items) {
      const label = `${i.team} · ${i.kit} · ${i.season}`;
      const cur = map.get(label) ?? { label, units: 0, valueEur: 0 };
      cur.units += i.quantity;
      cur.valueEur += i.priceEur * i.quantity;
      map.set(label, cur);
    }
  }
  return [...map.values()].sort((a, b) => b.units - a.units).slice(0, limit);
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

export async function getCustomers(): Promise<CustomerRow[]> {
  const orders = await listAll();
  const map = new Map<string, CustomerRow>();
  for (const o of orders) {
    const key = o.email.toLowerCase();
    const cur = map.get(key);
    if (!cur) {
      map.set(key, {
        email: o.email,
        name: `${o.firstName} ${o.lastName}`.trim(),
        country: o.country,
        orders: 1,
        totalValueEur: o.subtotalEur,
        firstOrder: o.createdAt,
        lastOrder: o.createdAt,
      });
    } else {
      cur.orders += 1;
      cur.totalValueEur += o.subtotalEur;
      if (o.createdAt < cur.firstOrder) cur.firstOrder = o.createdAt;
      if (o.createdAt > cur.lastOrder) cur.lastOrder = o.createdAt;
    }
  }
  return [...map.values()].sort((a, b) => b.totalValueEur - a.totalValueEur);
}

export type Analytics = {
  orderValueEur: number;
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
  const orders = await listAll();
  const orderValueEur = orders.reduce((s, o) => s + o.subtotalEur, 0);
  const unitsSold = orders.reduce((s, o) => s + unitsOf(o), 0);

  const team = new Map<string, { label: string; units: number; valueEur: number }>();
  const size = new Map<string, number>();
  const country = new Map<string, { label: string; orders: number; valueEur: number }>();
  const status = new Map<string, number>();

  for (const o of orders) {
    status.set(o.status, (status.get(o.status) ?? 0) + 1);
    const c = country.get(o.country) ?? { label: o.country, orders: 0, valueEur: 0 };
    c.orders += 1;
    c.valueEur += o.subtotalEur;
    country.set(o.country, c);
    for (const i of o.items) {
      const t = team.get(i.team) ?? { label: i.team, units: 0, valueEur: 0 };
      t.units += i.quantity;
      t.valueEur += i.priceEur * i.quantity;
      team.set(i.team, t);
      size.set(i.size, (size.get(i.size) ?? 0) + i.quantity);
    }
  }

  const emails = new Set(orders.map((o) => o.email.toLowerCase()));

  return {
    orderValueEur,
    orderCount: orders.length,
    unitsSold,
    aovEur: orders.length ? Math.round(orderValueEur / orders.length) : 0,
    customers: emails.size,
    topItems: topItems(orders, 8),
    byTeam: [...team.values()].sort((a, b) => b.units - a.units).slice(0, 10),
    bySize: [...size.entries()].map(([label, units]) => ({ label, units })).sort((a, b) => b.units - a.units),
    byCountry: [...country.values()].sort((a, b) => b.valueEur - a.valueEur),
    byStatus: [...status.entries()].map(([status, count]) => ({ status, count })),
  };
}
