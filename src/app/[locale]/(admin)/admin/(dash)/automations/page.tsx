import { moduleBySlug } from "@/lib/admin-nav";
import { ModuleScaffold } from "../_components/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin — Automations" };

export default function AutomationsPage() {
  const mod = moduleBySlug("automations")!;
  return (
    <ModuleScaffold
      module={mod}
      note="Automations run actions when something happens (a new order, low stock, a status change). They need a workflow runner plus the email/notification integrations the actions rely on, so no rule runs until those exist — nothing fires silently in the background today."
      groups={[
        { title: "Triggers", items: ["New order", "Payment status change", "Low / out of stock", "Order status change", "Abandoned checkout"] },
        { title: "Actions", items: ["Send an email", "Change order status", "Add a tag / note", "Notify the team"] },
        { title: "Management", items: ["Enable / disable each rule", "Run history & errors", "Test a rule"] },
        { title: "Needs integration", items: ["Workflow runner", "Email / notification provider"] },
      ]}
    />
  );
}
