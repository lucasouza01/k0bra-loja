import Link from "next/link";
import { formatPrice } from "@/data/catalog";
import { listOrders } from "@/lib/orders";
import { moduleBySlug } from "@/lib/admin-nav";
import { PageHeader } from "../_components/ui";
import { OrderStatusTag } from "../_components/order-status";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin — Orders" };

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const all = await listOrders();
  const mod = moduleBySlug("orders")!;

  const q = ((await searchParams).q ?? "").trim();
  const query = q.toLowerCase();
  const orders = query
    ? all.filter((o) =>
        [o.orderNumber, o.firstName, o.lastName, `${o.firstName} ${o.lastName}`, o.email, o.country].some((v) =>
          (v ?? "").toLowerCase().includes(query),
        ),
      )
    : all;

  return (
    <>
      <PageHeader module={mod} />

      <form method="get" className="mb-5 -mt-2 flex flex-wrap items-center gap-2">
        <input
          type="search"
          name="q"
          defaultValue={q}
          placeholder="Search order #, customer, email…"
          className="h-10 w-full max-w-sm border border-line-strong bg-card px-3 text-sm text-ink focus:outline-none focus-visible:outline-2 focus-visible:outline-ink"
        />
        <button
          type="submit"
          className="h-10 bg-ink px-4 font-mono text-[11px] uppercase tracking-[0.12em] text-on-ink transition-colors hover:opacity-90"
        >
          Search
        </button>
        {q && (
          <Link href="/admin/orders" className="font-mono text-[11px] uppercase tracking-[0.12em] text-mute hover:text-ink">
            Clear
          </Link>
        )}
      </form>

      <p className="mb-6 text-sm text-mute">
        {q
          ? `${orders.length} result${orders.length === 1 ? "" : "s"} for “${q}”`
          : `${all.length} orders · recorded unpaid (no payment integration). Update status as you fulfil them.`}
      </p>

      {orders.length === 0 ? (
        <p className="border border-line bg-cloud p-8 text-center font-mono text-sm uppercase tracking-[0.12em] text-mute">
          {q ? "No orders match your search." : "No orders yet."}
        </p>
      ) : (
        <div className="overflow-x-auto border border-line">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="border-b border-line bg-cloud text-left font-mono text-[11px] uppercase tracking-[0.1em] text-mute">
                <th className="px-4 py-3 font-medium">Order</th>
                <th className="px-4 py-3 font-medium">Customer</th>
                <th className="px-4 py-3 font-medium">Items</th>
                <th className="px-4 py-3 font-medium">Subtotal</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Date</th>
                <th className="px-4 py-3 font-medium"></th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id} className="border-b border-line last:border-0">
                  <td className="px-4 py-3 font-mono text-ink">{o.orderNumber}</td>
                  <td className="px-4 py-3 text-ink">{o.firstName} {o.lastName}</td>
                  <td className="px-4 py-3 text-mute">{o.items.reduce((n, i) => n + i.quantity, 0)}</td>
                  <td className="px-4 py-3 font-mono text-ink">{formatPrice(o.subtotalEur)}</td>
                  <td className="px-4 py-3"><OrderStatusTag status={o.status} /></td>
                  <td className="px-4 py-3 font-mono text-[11px] text-faint">{new Date(o.createdAt).toISOString().slice(0, 10)}</td>
                  <td className="px-4 py-3 text-right">
                    <Link href={`/admin/orders/${o.id}`} className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink underline underline-offset-4 hover:text-mute">
                      View
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
