import { formatPrice } from "@/data/catalog";
import { getCustomers } from "@/lib/analytics";
import { moduleBySlug } from "@/lib/admin-nav";
import { PageHeader, StatTile } from "../_components/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin — Customers" };

function day(d: Date) {
  return new Date(d).toISOString().slice(0, 10);
}

export default async function CustomersPage() {
  const customers = await getCustomers();
  const mod = moduleBySlug("customers")!;
  const totalValue = Math.round(customers.reduce((s, c) => s + c.totalValueEur, 0) * 100) / 100;
  const paying = customers.filter((c) => c.orders > 0).length;
  const avgPerCustomer = paying ? Math.round((totalValue / paying) * 100) / 100 : 0;

  return (
    <>
      <PageHeader module={mod} />

      <div className="mb-8 grid gap-4 sm:grid-cols-3">
        <StatTile label="Customers" value={customers.length} />
        <StatTile label="Revenue" value={formatPrice(totalValue)} sub={`Money received · ${paying} paying customer${paying === 1 ? "" : "s"}`} />
        <StatTile label="Avg. per paying customer" value={formatPrice(avgPerCustomer)} sub="After coupons, incl. shipping" />
      </div>

      {customers.length === 0 ? (
        <p className="border border-line bg-cloud p-8 text-center font-mono text-sm uppercase tracking-[0.12em] text-mute">
          No customers yet — they appear here once orders are placed.
        </p>
      ) : (
        <div className="overflow-x-auto border border-line bg-card">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="border-b border-line text-left font-mono text-[10px] uppercase tracking-[0.12em] text-faint">
                <th className="px-4 py-3 font-normal">Customer</th>
                <th className="px-4 py-3 font-normal">Country</th>
                <th className="px-4 py-3 font-normal text-right">Paid orders</th>
                <th className="px-4 py-3 font-normal text-right">Total paid</th>
                <th className="px-4 py-3 font-normal">First order</th>
                <th className="px-4 py-3 font-normal">Last order</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {customers.map((c) => (
                <tr key={c.email} className="transition-colors hover:bg-cloud/40">
                  <td className="px-4 py-3">
                    <span className="block text-ink">{c.name || "—"}</span>
                    <span className="block font-mono text-[11px] text-faint">{c.email}</span>
                  </td>
                  <td className="px-4 py-3 text-mute">{c.country}</td>
                  <td className="px-4 py-3 text-right font-mono text-ink">{c.orders}</td>
                  <td className="px-4 py-3 text-right font-mono text-ink">{formatPrice(c.totalValueEur)}</td>
                  <td className="px-4 py-3 font-mono text-[12px] text-mute">{day(c.firstOrder)}</td>
                  <td className="px-4 py-3 font-mono text-[12px] text-mute">{day(c.lastOrder)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="mt-6 text-[12px] leading-relaxed text-faint">
        Customers are derived from placed orders grouped by email. Paid orders and totals count only
        money actually received (after coupons, incl. shipping) — pending, cancelled and refunded orders add €0. There are no multi-user accounts yet, and no
        personal data beyond what an order requires is stored.
      </p>
    </>
  );
}
