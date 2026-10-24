import { moduleBySlug } from "@/lib/admin-nav";
import { ModuleScaffold } from "../_components/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin — Code" };

export default function CodePage() {
  const mod = moduleBySlug("code")!;
  return (
    <ModuleScaffold
      module={mod}
      note="Injecting custom scripts, styles or embeds into the live store is powerful but risky (a bad snippet is an XSS or performance problem for every visitor). It is intentionally not enabled until there's a safe, reviewed way to add and roll back snippets. Analytics/pixel tags will live here once that exists."
      groups={[
        { title: "Snippets", items: ["Header / footer scripts", "Analytics & pixel tags", "Consent-gated loading"] },
        { title: "Styling", items: ["Custom CSS overrides"] },
        { title: "Embeds", items: ["Third-party widgets", "Enable / disable & roll back per snippet"] },
      ]}
    />
  );
}
