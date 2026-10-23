import Link from "next/link";
import { formatPrice } from "@/data/catalog";
import { countLowStock, countOutOfStock, countProducts } from "@/lib/products";
import { getOverviewStats } from "@/lib/analytics";
import { moduleBySlug } from "@/lib/admin-nav";
import { PageHeader, Panel, StatTile } from "./_components/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin — Overview" };

const QUICK = [
  { href: "/admin/products/new", label: "Add product" },
  { href: "/admin/orders", label: "Process orders" },
  { href: "/admin/inventory", label: "Update stock" },
];

export default async function OverviewPage() {
  const [stats, products, lowStock, outOfStock] = await Promise.all([
    getOverviewStats(),
    countProducts(),
    countLowStock(),
    countOutOfStock(),
  ]);
  const mod = moduleBySlug("")!;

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
                className="border border-line-strong px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.1em] text-ink transition-colors hover:bg-ink hover:text-on-ink"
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

      <div className="mt-8 grid gap-5 lg:grid-cols-2">
        <Panel
          title="Recent orders"
          right={
            <Link href="/admin/orders" className="font-mono text-[11px] uppercase tracking-[0.1em] text-mute hover:text-ink">
              All →
            </Link>
          }
        >
          {stats.recent.length === 0 ? (
            <p className="py-6 text-center font-mono text-[12px] uppercase tracking-[0.12em] text-faint">
              No orders yet
            </p>
          ) : (
            <ul className="divide-y divide-line">
              {stats.recent.map((o) => (
                <li key={o.id}>
                  <Link href={`/admin/orders/${o.id}`} className="flex items-center justify-between gap-3 py-3 transition-colors hover:text-mute">
                    <span className="font-mono text-sm text-ink">{o.orderNumber}</span>
                    <span className="flex-1 truncate px-3 text-sm text-mute">
                      {o.firstName} {o.lastName}
                    </span>
                    <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-faint">{o.status}</span>
                    <span className="font-mono text-sm text-ink">{formatPrice(o.subtotalEur)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel
          title="Best sellers"
          right={
            <Link href="/admin/analytics" className="font-mono text-[11px] uppercase tracking-[0.1em] text-mute hover:text-ink">
              Analytics →
            </Link>
          }
        >
          {stats.topItems.length === 0 ? (
            <p className="py-6 text-center font-mono text-[12px] uppercase tracking-[0.12em] text-faint">
              No sales yet
            </p>
          ) : (
            <ul className="divide-y divide-line">
              {stats.topItems.map((t) => (
                <li key={t.label} className="flex items-center justify-between gap-3 py-3">
                  <span className="min-w-0 flex-1 truncate text-sm text-ink">{t.label}</span>
                  <span className="font-mono text-[11px] text-mute">{t.units} units</span>
                  <span className="font-mono text-sm text-ink">{formatPrice(t.valueEur)}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <p className="mt-8 text-[12px] leading-relaxed text-faint">
        Figures are computed live from real orders in the database. This store processes no payments, so
        monetary totals are the value of placed (unpaid) orders, not received revenue.
      </p>
    </>
  );
}
