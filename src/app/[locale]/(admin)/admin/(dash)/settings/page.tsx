import { getSession } from "@/lib/auth";
import { moduleBySlug } from "@/lib/admin-nav";
import { PageHeader, Panel } from "../_components/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin — Settings" };

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-line py-2.5 last:border-0">
      <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-faint">{k}</span>
      <span className="text-sm text-ink">{v}</span>
    </div>
  );
}

export default async function SettingsPage() {
  const session = await getSession();
  const mod = moduleBySlug("settings")!;

  return (
    <>
      <PageHeader module={mod} />

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="Store (current)">
          <Row k="Store name" v="K0bra" />
          <Row k="Currency" v="EUR (€)" />
          <Row k="Locales" v="en · pt · es · fr" />
          <Row k="Default locale" v="en" />
        </Panel>

        <Panel title="Users & security (current)">
          <Row k="Signed in as" v={session?.email ?? "—"} />
          <Row k="Auth" v="Single admin identity (env) + signed JWT cookie" />
          <Row k="MFA" v="Not enabled" />
          <Row k="Secrets" v="Server-side env vars only" />
        </Panel>

        <Panel title="Payments">
          <Row k="Provider" v="None connected" />
          <Row k="Status" v="No payments processed" />
        </Panel>

        <Panel title="Integrations">
          <Row k="Database" v="PostgreSQL (Neon)" />
          <Row k="Payment provider" v="Not connected" />
          <Row k="Shipping platform" v="Not connected" />
          <Row k="Transactional email" v="Not connected" />
        </Panel>
      </div>

      <div className="mt-8 border border-dashed border-line-strong bg-cloud p-5">
        <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink">Editable settings — planned</p>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-mute">
          Making these editable from the dashboard (store identity & logo, tax &amp; legal pages, shipping zones &amp;
          rates, admin roles &amp; permissions, MFA, activity log, backups, and provider integrations) is planned. For
          now they are configured in code and environment variables, which keeps credentials off the client and out of
          the database.
        </p>
      </div>
    </>
  );
}
