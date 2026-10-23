import Link from "next/link";
import { formatPrice } from "@/data/catalog";
import { listOrders } from "@/lib/orders";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin — Orders" };

function StatusTag({ status }: { status: string }) {
  const tone =
    status === "SHIPPED" ? "bg-ink text-on-ink" : status === "CANCELLED" ? "border border-[#b4231f] text-[#b4231f]" : "border border-line-strong text-ink";
  return <span className={`inline-flex px-2 py-1 font-mono text-[10px] uppercase tracking-[0.12em] ${tone}`}>{status}</span>;
}

export default async function AdminOrdersPage() {
  const orders = await listOrders();

  return (
    <>
      <h1 className="display text-3xl text-ink">
        Orders <span className="font-mono text-sm text-mute">({orders.length})</span>
      </h1>
      <p className="mt-2 text-sm text-mute">Orders are recorded unpaid (no payment integration). Update status as you fulfil them.</p>

      {orders.length === 0 ? (
        <p className="mt-8 border border-line bg-cloud p-8 text-center font-mono text-sm uppercase tracking-[0.12em] text-mute">
          No orders yet.
        </p>
      ) : (
        <div className="mt-8 overflow-x-auto border border-line">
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
                  <td className="px-4 py-3"><StatusTag status={o.status} /></td>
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
