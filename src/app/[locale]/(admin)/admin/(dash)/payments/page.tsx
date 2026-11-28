import { moduleBySlug } from "@/lib/admin-nav";
import { revolutConfigured, revolutWebhookConfigured } from "@/lib/revolut";
import { listOrders } from "@/lib/orders";
import { formatPrice } from "@/data/catalog";
import { cn } from "@/lib/cn";
import { PageHeader, Panel, StatTile, ModuleScaffold } from "../_components/ui";
import { RegisterWebhook } from "./RegisterWebhook";
import { RegisterApplePay } from "./RegisterApplePay";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin — Payments" };

export default async function PaymentsPage() {
  const mod = moduleBySlug("payments")!;

  // No provider connected → keep the honest scaffold (no fake transactions).
  if (!revolutConfigured()) {
    return (
      <ModuleScaffold
        module={mod}
        note="No payment provider is connected yet, so this store processes no payments — orders are recorded as PENDING / unpaid and no transaction is ever simulated. Set the REVOLUT_SECRET_KEY (and webhook secret) environment variables to accept payments via Revolut; transactions then appear here. Full card numbers and security codes are never stored — that stays with Revolut."
        groups={[
          { title: "Transactions", items: ["Linked order number", "Amount & currency", "Payment status", "Provider reference", "Date & time"] },
          { title: "Refunds", items: ["Full & partial refunds (via provider)", "Refund history"] },
          { title: "Reconciliation", items: ["Match payments to orders", "Pending / failed payments", "Export reports"] },
          { title: "To connect Revolut", items: ["Revolut Business → Merchant account", "Set REVOLUT_SECRET_KEY on the host", "Register the /api/revolut/webhook endpoint", "Set REVOLUT_WEBHOOK_SECRET"] },
        ]}
      />
    );
  }

  const orders = await listOrders("all");
  const viaRevolut = orders.filter((o) => o.revolutOrderId);
  const paid = viaRevolut.filter((o) => o.status === "PAID");
  const pending = viaRevolut.filter((o) => o.status === "PENDING");
  const paidTotal = paid.reduce((s, o) => s + (o.subtotalEur - o.discountEur), 0);
  const env = process.env.REVOLUT_ENV === "production" ? "Production" : "Sandbox";

  return (
    <>
      <PageHeader module={mod} />

      <div className="mb-6 rounded-xl border border-line bg-card p-4 admin-shadow">
        <p className="text-sm text-ink">
          Revolut is connected (<span className="font-mono">{env}</span>). Payment is confirmed
          server-side by the <span className="font-mono">/api/revolut/webhook</span> endpoint — the
          browser redirect alone never marks an order paid.
        </p>
      </div>

      <div className="mb-6">
        <RegisterWebhook alreadyConfigured={revolutWebhookConfigured()} />
        <RegisterApplePay />
      </div>

      <div className="mb-8 grid gap-4 sm:grid-cols-3">
        <StatTile label="Paid via Revolut" value={paid.length} />
        <StatTile label="Awaiting payment" value={pending.length} />
        <StatTile label="Collected" value={formatPrice(paidTotal)} sub="paid orders, net of discounts" />
      </div>

      <Panel title="Payments">
        {viaRevolut.length === 0 ? (
          <p className="py-8 text-center text-sm text-faint">No Revolut payments yet.</p>
        ) : (
          <ul className="divide-y divide-line">
            {viaRevolut.slice(0, 50).map((o) => (
              <li key={o.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <span className="font-mono text-sm text-ink">{o.orderNumber}</span>
                  <span className="ml-3 font-mono text-[11px] text-faint">
                    {new Date(o.createdAt).toLocaleDateString()}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-sm text-ink">{formatPrice(o.subtotalEur - o.discountEur)}</span>
                  <span
                    className={cn(
                      "inline-flex items-center rounded-full px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.08em]",
                      o.status === "PAID" ? "bg-[color:var(--success-bg)] text-[color:var(--success-fg)]" : "bg-[color:var(--warning-bg)] text-[color:var(--warning-fg)]",
                    )}
                  >
                    {o.status === "PAID" ? "Paid" : "Pending"}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}
