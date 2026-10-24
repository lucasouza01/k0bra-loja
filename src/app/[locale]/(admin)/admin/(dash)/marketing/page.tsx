import { moduleBySlug } from "@/lib/admin-nav";
import { ModuleScaffold } from "../_components/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin — Marketing" };

export default function MarketingPage() {
  const mod = moduleBySlug("marketing")!;
  return (
    <ModuleScaffold
      module={mod}
      note="Marketing channels need external providers (an email service, ad accounts, social APIs). Until those are connected, nothing is sent, scheduled or tracked here — no campaign, open rate or spend is shown that the store can't back up. SEO fields and on-site campaigns can be built on the existing database first."
      groups={[
        { title: "Channels", items: ["Email campaigns & newsletter", "Social posts", "Google / Meta ads", "Push notifications"] },
        { title: "SEO", items: ["Per-page titles & descriptions", "Sitemap & robots", "Redirects", "Structured data"] },
        { title: "Campaigns", items: ["Schedule & audience", "UTM links", "Landing pages", "Attributed revenue"] },
        { title: "Needs integration", items: ["Transactional/marketing email provider", "Ad & social accounts", "Analytics"] },
      ]}
    />
  );
}
