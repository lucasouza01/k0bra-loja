import Link from "next/link";
import { formatPrice } from "@/data/catalog";
import { countLowStock, countOutOfStock, countProducts } from "@/lib/products";
import { getOverviewStats, getOrdersTimeseries } from "@/lib/analytics";
import { moduleBySlug } from "@/lib/admin-nav";
import { PageHeader, Panel, StatTile } from "./_components/ui";
import { OrdersChart } from "./_components/OrdersChart";
import { OrderStatusTag } from "./_components/order-status";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin — Overview" };

const QUICK = [
  { href: "/admin/products/new", label: "Add product", primary: true },
  { href: "/admin/orders", label: "Process orders" },
  { href: "/admin/inventory", label: "Update stock" },
];

export default async function OverviewPage() {
  const [stats, series, products, lowStock, outOfStock] = await Promise.all([
    getOverviewStats(),
    getOrdersTimeseries(14),
    countProducts(),
    countLowStock(),
    countOutOfStock(),
  ]);
  const mod = moduleBySlug("")!;
  const maxUnits = Math.max(1, ...stats.topItems.map((t) => t.units));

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
                    ? "rounded-lg bg-[var(--accent)] px-3.5 py-2 font-mono text-[11px] uppercase tracking-[0.1em] text-[color:var(--accent-ink)] transition-colors hover:bg-[var(--accent-600)]"
                    : "rounded-lg border border-line px-3.5 py-2 font-mono text-[11px] uppercase tracking-[0.1em] text-ink transition-colors hover:bg-cloud"
                }
              >
                {q.label}
              </Link>
            ))}
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile
          label="Order value"
          value={formatPrice(stats.orderValueEur)}
          sub="Unpaid — sum of placed orders (no payments processed)"
        />
        <StatTile label="Total orders" value={stats.orderCount} href="/admin/orders" />
        <StatTile label="Avg. order value" value={formatPrice(stats.aovEur)} sub="Order value ÷ orders" />
        <StatTile label="Pending orders" value={stats.pending} sub="Awaiting processing" href="/admin/orders" />
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile label="Products" value={products} href="/admin/products" />
        <StatTile label="Units ordered" value={stats.unitsSold} />
        <StatTile label="Low stock (≤12)" value={lowStock} sub="Running low" href="/admin/inventory" />
        <StatTile label="Out of stock" value={outOfStock} sub="Needs restock" href="/admin/inventory" />
      </div>

      {/* Chart */}
      <div className="mt-6">
        <Panel
          title="Order value — last 14 days"
          right={
            <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-faint">
              {series.reduce((s, d) => s + d.orders, 0)} orders · {formatPrice(series.reduce((s, d) => s + d.valueEur, 0))}
            </span>
          }
        >
          <OrdersChart data={series} />
        </Panel>
      </div>

      {/* Recent orders + best sellers */}
      <div className="mt-6 grid gap-6 lg:grid-cols-5">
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
                      <th className="px-5 py-2.5 text-right font-normal">Value</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {stats.recent.map((o) => (
                      <tr key={o.id} className="transition-colors hover:bg-cloud/60">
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
                        <td className="px-5 py-3 text-right font-mono text-ink">{formatPrice(o.subtotalEur)}</td>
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
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-cloud">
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
        Figures are computed live from real orders in the database. This store processes no payments, so monetary
        totals are the value of placed (unpaid) orders, not received revenue.
      </p>
    </>
  );
}
