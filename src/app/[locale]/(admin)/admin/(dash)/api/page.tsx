import { moduleBySlug } from "@/lib/admin-nav";
import { ModuleScaffold } from "../_components/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin — API" };

export default function ApiPage() {
  const mod = moduleBySlug("api")!;
  return (
    <ModuleScaffold
      module={mod}
      note="A public API and outgoing webhooks need authentication, rate limiting and signing infrastructure built first. None is exposed yet, so there are no live keys or endpoints — nothing here grants access until that backend exists. Keys, when added, are shown once and stored hashed, never in the browser or the database in plain text."
      groups={[
        { title: "API keys", items: ["Create & revoke keys", "Scopes per key", "Last-used timestamps"] },
        { title: "Webhooks", items: ["Subscribe to events (orders, products)", "Endpoint URLs", "Signing secret", "Delivery log & retries"] },
        { title: "Reference", items: ["Endpoint docs", "Rate limits"] },
      ]}
    />
  );
}
