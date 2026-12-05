import Link from "next/link";
import { formatPrice, orderTotalEur } from "@/data/catalog";
import { countLowStock, countOutOfStock, countProducts } from "@/lib/products";
import { getOverviewStats, getOrdersTimeseries } from "@/lib/analytics";
import { moduleBySlug } from "@/lib/admin-nav";
import { PageHeader, Panel, StatTile } from "./_components/ui";
import { ActionHero, ActivityHeatmap, StatusSplit, WeekBars } from "./_components/dashboard";
import { OrdersChart } from "./_components/OrdersChart";
import { OrderStatusTag } from "./_components/order-status";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin — Overview" };

const QUICK = [
  { href: "/admin/products/new", label: "Add product", primary: true },
  { href: "/admin/orders", label: "Process orders" },
  { href: "/admin/inventory", label: "Update stock" },
];

/** Mon/Tue/… from a YYYY-MM-DD bucket, for the weekly bar chart's day labels. */
function weekdayLetter(dateISO: string): string {
  return new Date(`${dateISO}T00:00:00Z`).toLocaleDateString("en", { weekday: "short", timeZone: "UTC" }).slice(0, 2);
}

/** Week-over-week change as a StatTile delta chip; handles a zero baseline. */
function weekDelta(current: number, previous: number): { text: string; dir: "up" | "down" | "flat" } {
  if (previous === 0) {
    if (current === 0) return { text: "–", dir: "flat" };
    return { text: "New", dir: "up" };
  }
  const pct = Math.round(((current - previous) / previous) * 100);
  if (pct === 0) return { text: "±0%", dir: "flat" };
  return { text: `${pct > 0 ? "+" : ""}${pct}%`, dir: pct > 0 ? "up" : "down" };
}

const STATUS_BAR_CLS: Record<string, string> = {
  PENDING: "bg-[color:var(--warning-fg)]",
  PROCESSING: "bg-[var(--accent)]",
  SHIPPED: "bg-[var(--accent)]",
  PAID: "bg-[color:var(--success-fg)]",
  DELIVERED: "bg-[color:var(--success-fg)]",
  CANCELLED: "bg-[color:var(--danger-fg)]",
  REFUNDED: "bg-[color:var(--danger-fg)]",
};

export default async function OverviewPage() {
  const [stats, series, products, lowStock, outOfStock] = await Promise.all([
    getOverviewStats(),
    getOrdersTimeseries(30),
    countProducts(),
    countLowStock(),
    countOutOfStock(),
  ]);
  const mod = moduleBySlug("")!;
  const maxUnits = Math.max(1, ...stats.topItems.map((t) => t.units));

  // Week-over-week comparison, derived from the same 30-day series (no extra query).
  const last7 = series.slice(-7);
  const prev7 = series.slice(-14, -7);
  const last7Orders = last7.reduce((s, d) => s + d.orders, 0);
  const prev7Orders = prev7.reduce((s, d) => s + d.orders, 0);
  const last7Value = last7.reduce((s, d) => s + d.valueEur, 0);
  const prev7Value = prev7.reduce((s, d) => s + d.valueEur, 0);

  const weekBars = last7.map((d) => ({ label: weekdayLetter(d.date), value: d.orders }));
  const heatmap = series.map((d) => ({ label: d.label, value: d.orders }));

  const statusCounts = stats.statusCounts.sort((a, b) => b.count - a.count);

  return (
    <>
      <PageHeader
        module={mod}
        action={
          <div className="hidden gap-2 sm:flex">
            {QUICK.map((q) => (
              <Link
                key={q.href}
                href={q.href}
                className={
                  q.primary
                    ? "rounded-full bg-[var(--accent)] px-4 py-2 font-mono text-[11px] uppercase tracking-[0.1em] text-[color:var(--accent-ink)] transition-colors hover:bg-[var(--accent-600)]"
                    : "rounded-full border border-line px-4 py-2 font-mono text-[11px] uppercase tracking-[0.1em] text-ink transition-colors hover:bg-cloud"
                }
              >
                {q.label}
              </Link>
            ))}
          </div>
        }
      />

      {/* The one thing to look at first: what needs the admin's attention right now. */}
      <ActionHero
        eyebrow={stats.pending > 0 ? "Needs attention" : "All caught up"}
        title={
          stats.pending > 0
            ? `${stats.pending} paid order${stats.pending === 1 ? "" : "s"} to fulfil`
            : "Nothing needs you right now"
        }
        meta={[
          { label: "paid orders · last 30 days", value: String(series.reduce((s, d) => s + d.orders, 0)) },
          { label: "revenue received · last 30 days", value: formatPrice(Math.round(series.reduce((s, d) => s + d.valueEur, 0) * 100) / 100) },
        ]}
        cta={{ label: stats.pending > 0 ? "Process orders" : "View orders", href: "/admin/orders" }}
        secondaryCta={{ label: "Add product", href: "/admin/products/new" }}
      />

      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile
          label="Revenue"
          value={formatPrice(stats.revenueEur)}
          sub={`Money received · ${stats.paidCount} paid order${stats.paidCount === 1 ? "" : "s"} · after coupons, incl. shipping`}
          delta={weekDelta(last7Value, prev7Value)}
        />
        <StatTile label="Total orders" value={stats.orderCount} sub="Paid orders only" href="/admin/orders" delta={weekDelta(last7Orders, prev7Orders)} />
        <StatTile label="Avg. order value" value={formatPrice(stats.aovEur)} sub="Revenue ÷ paid orders" />
        <StatTile label="To fulfil" value={stats.pending} sub="Paid, not shipped yet" href="/admin/orders" />
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatTile
          label="Unpaid checkouts"
          value={stats.unpaidCount}
          sub={stats.unpaidCount ? `${formatPrice(stats.unpaidValueEur)} not paid · reminders sent automatically` : "Not counted as orders"}
          href="/admin/orders?view=unpaid"
        />
        <StatTile label="Products" value={products} href="/admin/products" />
        <StatTile label="Units sold" value={stats.unitsSold} sub="From paid orders" />
        <StatTile label="Low stock (≤12)" value={lowStock} sub="Running low" href="/admin/inventory" />
        <StatTile label="Out of stock" value={outOfStock} sub="Needs restock" href="/admin/inventory" />
      </div>

      {/* Glance row: this week, the last 30 days, and the status mix. */}
      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <Panel title="This week">
          <p className="mb-4 font-mono text-[11px] uppercase tracking-[0.1em] text-faint">{last7Orders} paid orders</p>
          <WeekBars data={weekBars} />
        </Panel>
        <Panel title="Last 30 days">
          <p className="mb-4 font-mono text-[11px] uppercase tracking-[0.1em] text-faint">
            {series.filter((d) => d.orders > 0).length} active day{series.filter((d) => d.orders > 0).length === 1 ? "" : "s"}
          </p>
          <ActivityHeatmap data={heatmap} />
        </Panel>
        <Panel title="Orders by status">
          {stats.orderCount === 0 ? (
            <p className="py-6 text-center font-mono text-[12px] uppercase tracking-[0.12em] text-faint">No orders yet</p>
          ) : (
            <StatusSplit counts={statusCounts.map((s) => ({ status: s.status, count: s.count, cls: STATUS_BAR_CLS[s.status] ?? "bg-cloud-2" }))} />
          )}
        </Panel>
      </div>

      {/* Chart */}
      <div className="mt-4">
        <Panel
          title="Revenue received — last 30 days"
          right={
            <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-faint">
              {series.reduce((s, d) => s + d.orders, 0)} orders · {formatPrice(Math.round(series.reduce((s, d) => s + d.valueEur, 0) * 100) / 100)} received
            </span>
          }
        >
          <OrdersChart data={series} />
        </Panel>
      </div>

      {/* Recent orders + best sellers */}
      <div className="mt-4 grid gap-4 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <Panel
            title="Recent orders"
            right={
              <Link href="/admin/orders" className="font-mono text-[11px] uppercase tracking-[0.1em] text-mute hover:text-[color:var(--accent)]">
                View all →
              </Link>
            }
          >
            {stats.recent.length === 0 ? (
              <p className="py-6 text-center font-mono text-[12px] uppercase tracking-[0.12em] text-faint">No orders yet</p>
            ) : (
              <div className="-mx-5 -mb-5 overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-line text-left font-mono text-[10px] uppercase tracking-[0.12em] text-faint">
                      <th className="px-5 py-2.5 font-normal">Order</th>
                      <th className="px-3 py-2.5 font-normal">Customer</th>
                      <th className="px-3 py-2.5 font-normal">Status</th>
                      <th className="px-5 py-2.5 text-right font-normal">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {stats.recent.map((o) => (
                      <tr key={o.id} className="transition-colors hover:bg-cloud">
                        <td className="px-5 py-3">
                          <Link href={`/admin/orders/${o.id}`} className="font-mono text-[13px] text-ink hover:text-[color:var(--accent)]">
                            {o.orderNumber}
                          </Link>
                        </td>
                        <td className="max-w-[180px] truncate px-3 py-3 text-mute">
                          {o.firstName} {o.lastName}
                        </td>
                        <td className="px-3 py-3">
                          <OrderStatusTag status={o.status} />
                        </td>
                        <td className="px-5 py-3 text-right font-mono text-ink">{formatPrice(orderTotalEur(o))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        </div>

        <div className="lg:col-span-2">
          <Panel
            title="Best sellers"
            right={
              <Link href="/admin/analytics" className="font-mono text-[11px] uppercase tracking-[0.1em] text-mute hover:text-[color:var(--accent)]">
                Analytics →
              </Link>
            }
          >
            {stats.topItems.length === 0 ? (
              <p className="py-6 text-center font-mono text-[12px] uppercase tracking-[0.12em] text-faint">No sales yet</p>
            ) : (
              <ul className="space-y-3.5">
                {stats.topItems.map((t, i) => (
                  <li key={t.label}>
                    <div className="flex items-center justify-between gap-3">
                      <span className="flex min-w-0 items-center gap-2">
                        <span className="font-mono text-[11px] tabular-nums text-faint">{i + 1}</span>
                        <span className="truncate text-[13px] text-ink">{t.label}</span>
                      </span>
                      <span className="shrink-0 font-mono text-[12px] text-mute">{t.units}×</span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-cloud-2">
                      <div className="h-full rounded-full bg-[var(--accent)]" style={{ width: `${(t.units / maxUnits) * 100}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>

      <p className="mt-7 text-[12px] leading-relaxed text-faint">
        Figures are computed live from real orders in the database — nothing here is estimated or simulated.
      </p>
    </>
  );
}
