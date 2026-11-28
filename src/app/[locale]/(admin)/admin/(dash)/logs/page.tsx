import Link from "next/link";
import { formatPrice } from "@/data/catalog";
import { listOrders } from "@/lib/orders";
import { moduleBySlug } from "@/lib/admin-nav";
import { PageHeader, Panel } from "../_components/ui";
import { OrderStatusTag } from "../_components/order-status";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin — Logs" };

function when(d: Date) {
  return new Date(d).toISOString().slice(0, 16).replace("T", " ");
}

export default async function LogsPage() {
  const mod = moduleBySlug("logs")!;
  const orders = (await listOrders("all")).slice(0, 50);

  return (
    <>
      <PageHeader module={mod} />

      <div className="mb-6 border border-dashed border-line-strong bg-cloud p-4">
        <p className="text-sm leading-relaxed text-mute">
          This is a live feed of <span className="text-ink">order events</span> from the database. A full admin audit
          log (who changed what, and when) isn&apos;t recorded yet — that needs an events table written on every admin
          action. Nothing here is fabricated.
        </p>
      </div>

      <Panel title="Recent order activity">
        {orders.length === 0 ? (
          <p className="py-6 text-center font-mono text-[12px] uppercase tracking-[0.12em] text-faint">No activity yet</p>
        ) : (
          <ul className="divide-y divide-line">
            {orders.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center gap-3 py-3">
                <span className="font-mono text-[11px] text-faint">{when(o.createdAt)}</span>
                <span className="text-sm text-ink">Order placed</span>
                <Link href={`/admin/orders/${o.id}`} className="font-mono text-sm text-ink underline underline-offset-4 hover:text-mute">
                  {o.orderNumber}
                </Link>
                <span className="flex-1 truncate text-sm text-mute">
                  {o.firstName} {o.lastName} · {o.country}
                </span>
                <OrderStatusTag status={o.status} />
                <span className="font-mono text-sm text-ink">{formatPrice(o.subtotalEur)}</span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}
