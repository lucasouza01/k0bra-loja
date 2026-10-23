import { moduleBySlug } from "@/lib/admin-nav";
import { ModuleScaffold } from "../_components/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin — Customer Service" };

export default function SupportPage() {
  const mod = moduleBySlug("support")!;
  return (
    <ModuleScaffold
      module={mod}
      note="A help inbox needs an inbound email or contact-form pipeline to receive real messages. Until that is connected, no conversations are shown — the module never invents tickets. Each request will link to its related order so size, exchange and delivery questions have full context."
      groups={[
        { title: "Inbox", items: ["Help requests & messages", "Request status", "Assigned agent", "Notes & conversation history", "Canned responses"] },
        { title: "Request types", items: ["Sizing questions", "Exchange requests", "Return requests", "Delivery problems", "Failed payments"] },
        { title: "Context", items: ["Link to the related order", "Customer history"] },
        { title: "Needs integration", items: ["Inbound email / contact form pipeline"] },
      ]}
    />
  );
}
