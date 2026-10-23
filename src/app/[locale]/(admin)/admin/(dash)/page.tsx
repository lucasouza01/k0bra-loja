import Link from "next/link";
import { formatPrice } from "@/data/catalog";
import { countLowStock, countProducts } from "@/lib/products";
import { countOrders, listOrders } from "@/lib/orders";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin — Dashboard" };

function StatCard({ label, value, href }: { label: string; value: number; href: string }) {
  return (
    <Link href={href} className="border border-line bg-card p-6 transition-colors hover:border-line-strong">
      <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-mute">{label}</p>
      <p className="display mt-3 text-4xl text-ink">{value}</p>
    </Link>
  );
}

export default async function AdminDashboardPage() {
  const [products, lowStock, orders, all] = await Promise.all([
    countProducts(),
    countLowStock(),
    countOrders(),
    listOrders(),
  ]);
  const latest = all.slice(0, 6);

  return (
    <>
      <h1 className="display text-3xl text-ink">Dashboard</h1>

      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        <StatCard label="Products" value={products} href="/admin/products" />
        <StatCard label="Low stock (≤12)" value={lowStock} href="/admin/products" />
        <StatCard label="Orders" value={orders} href="/admin/orders" />
      </div>

      <div className="mt-12 flex items-center justify-between">
        <h2 className="display text-2xl text-ink">Recent orders</h2>
        <Link href="/admin/orders" className="font-mono text-[11px] uppercase tracking-[0.12em] text-mute hover:text-ink">
          All orders →
        </Link>
      </div>

      {latest.length === 0 ? (
        <p className="mt-6 border border-line bg-cloud p-8 text-center font-mono text-sm uppercase tracking-[0.12em] text-mute">
          No orders yet.
        </p>
      ) : (
        <ul className="mt-6 divide-y divide-line border-y border-line">
          {latest.map((o) => (
            <li key={o.id}>
              <Link href={`/admin/orders/${o.id}`} className="flex items-center justify-between gap-3 py-4 transition-colors hover:text-mute">
                <span className="font-mono text-sm text-ink">{o.orderNumber}</span>
                <span className="flex-1 px-4 text-sm text-mute">{o.firstName} {o.lastName}</span>
                <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-faint">{o.status}</span>
                <span className="font-mono text-sm text-ink">{formatPrice(o.subtotalEur)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
