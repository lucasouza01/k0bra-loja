import { getSession } from "@/lib/auth";
import { moduleBySlug } from "@/lib/admin-nav";
import { PageHeader, Panel } from "../_components/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin — Security" };

function Row({ k, v, ok }: { k: string; v: string; ok?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-line py-2.5 last:border-0">
      <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-faint">{k}</span>
      <span className={ok === false ? "text-sm text-mute" : "text-sm text-ink"}>{v}</span>
    </div>
  );
}

export default async function SecurityPage() {
  const session = await getSession();
  const mod = moduleBySlug("security")!;

  return (
    <>
      <PageHeader module={mod} />

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="Access (current)">
          <Row k="Signed in as" v={session?.email ?? "—"} />
          <Row k="Authentication" v="Single admin identity (env vars)" />
          <Row k="Session" v="Signed JWT cookie (HTTP-only), jose HS256" />
          <Row k="Multi-factor (MFA)" v="Not enabled" ok={false} />
        </Panel>
        <Panel title="Protection (current)">
          <Row k="Secrets" v="Server-side env vars only" />
          <Row k="Admin pages" v="Guarded — redirect to login without a session" />
          <Row k="Passwords/cards stored" v="None (no payment integration)" />
          <Row k="Transport" v="HTTPS (host-managed)" />
        </Panel>
      </div>

      <div className="mt-8 border border-dashed border-line-strong bg-cloud p-5">
        <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink">Planned</p>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-mute">
          Multiple admin accounts with roles &amp; permissions, multi-factor authentication, an IP allow-list, an
          activity/audit log, and session management (see &amp; revoke active sessions). These need a users table and
          an events table, which don&apos;t exist yet — the admin is currently a single identity from environment
          variables.
        </p>
      </div>
    </>
  );
}
