import Link from "next/link";
import { formatPrice, orderTotalEur } from "@/data/catalog";
import { listOrders } from "@/lib/orders";
import { moduleBySlug } from "@/lib/admin-nav";
import { PageHeader } from "../_components/ui";
import { OrderStatusSelect } from "../_components/OrderStatusSelect";
import { generateDemoOrdersAction, clearDemoOrdersAction } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin — Orders" };

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; demo?: string }>;
}) {
  const all = await listOrders();
  const mod = moduleBySlug("orders")!;

  const sp = await searchParams;
  const demoMsg =
    sp.demo === "added"
      ? "Sample (demo) orders added."
      : sp.demo === "cleared"
        ? "Demo orders removed."
        : sp.demo === "noproducts"
          ? "Add some products first."
          : null;
  const q = (sp.q ?? "").trim();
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
      <PageHeader
        module={mod}
        action={
          <div className="flex items-center gap-2">
            <form action={generateDemoOrdersAction}>
              <button
                type="submit"
                className="h-9 rounded-full border border-line px-3.5 font-mono text-[11px] uppercase tracking-[0.1em] text-ink transition-colors hover:bg-cloud"
              >
                + Demo orders
              </button>
            </form>
            <form action={clearDemoOrdersAction}>
              <button
                type="submit"
                className="h-9 rounded-full border border-dashed border-line-strong px-3.5 font-mono text-[11px] uppercase tracking-[0.1em] text-mute transition-colors hover:border-[color:var(--danger-fg)] hover:text-[color:var(--danger-fg)]"
              >
                Clear demo
              </button>
            </form>
          </div>
        }
      />

      {demoMsg && <p className="mb-5 font-mono text-[12px] text-ink">{demoMsg}</p>}
      <p className="mb-5 -mt-2 text-[12px] leading-relaxed text-faint">
        &quot;+ Demo orders&quot; inserts clearly-labelled sample orders (order #DEMO-…) so the dashboard has data to show —
        they are not real sales. Use &quot;Clear demo&quot; to remove them before going live.
      </p>

      <form method="get" className="mb-5 flex flex-wrap items-center gap-2">
        <input
          type="search"
          name="q"
          defaultValue={q}
          placeholder="Search order #, customer, email…"
          className="h-10 w-full max-w-sm rounded-full border border-line-strong bg-card px-4 text-sm text-ink focus:outline-none focus-visible:outline-2 focus-visible:outline-ink"
        />
        <button
          type="submit"
          className="h-10 rounded-full bg-ink px-4 font-mono text-[11px] uppercase tracking-[0.12em] text-on-ink transition-colors hover:bg-ink-2"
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
          : `${all.length} orders · status updates automatically once Revolut confirms payment.`}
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
                <th className="px-4 py-3 font-medium">Paid total</th>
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
                  <td className="px-4 py-3 font-mono text-ink">
                    {o.discountEur > 0 ? (
                      <span className="flex items-baseline gap-1.5">
                        <span className="text-[11px] text-faint line-through">{formatPrice(o.subtotalEur)}</span>
                        <span>{formatPrice(orderTotalEur(o))}</span>
                      </span>
                    ) : (
                      formatPrice(orderTotalEur(o))
                    )}
                  </td>
                  <td className="px-4 py-3"><OrderStatusSelect id={o.id} status={o.status} /></td>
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
