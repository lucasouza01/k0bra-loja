import { moduleBySlug } from "@/lib/admin-nav";
import { ModuleScaffold } from "../_components/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin — Payments" };

export default function PaymentsPage() {
  const mod = moduleBySlug("payments")!;
  return (
    <ModuleScaffold
      module={mod}
      note="This store processes no payments. Orders are recorded as PENDING / unpaid and no transaction is ever simulated. A real payment provider (e.g. Stripe) must be connected before transactions, refunds or reconciliation can appear here. The dashboard will never store full card numbers or security codes — that stays with the provider."
      groups={[
        { title: "Transactions", items: ["Linked order number", "Amount & currency", "Payment method", "Transaction status", "Provider reference", "Date & time"] },
        { title: "Refunds", items: ["Full & partial refunds", "Refund history", "Provider fees (when available)"] },
        { title: "Reconciliation", items: ["Match payments to orders", "Pending / failed payments", "Export reports"] },
        { title: "Needs integration", items: ["Payment provider account", "Server-side price validation on capture", "Refund API access"] },
      ]}
    />
  );
}
