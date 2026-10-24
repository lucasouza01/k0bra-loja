import { moduleBySlug } from "@/lib/admin-nav";
import { ModuleScaffold } from "../_components/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin — Agents" };

export default function AgentsPage() {
  const mod = moduleBySlug("agents")!;
  return (
    <ModuleScaffold
      module={mod}
      note="AI agents (draft support replies, triage orders, answer product questions) need an AI provider and an API key before they can do anything. None is connected, so no agent acts on your store or customers yet. When enabled, agents will propose actions for review rather than act unattended."
      groups={[
        { title: "Assistants", items: ["Support reply drafts", "Order triage", "Product Q&A", "Catalog copywriting help"] },
        { title: "Controls", items: ["Scope & permissions per agent", "Guardrails", "Human review before send", "Activity log"] },
        { title: "Needs integration", items: ["AI provider + API key", "Access to the data each agent needs"] },
      ]}
    />
  );
}
