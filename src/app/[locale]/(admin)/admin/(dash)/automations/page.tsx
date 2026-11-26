import { moduleBySlug } from "@/lib/admin-nav";
import { AUTOMATIONS, automationStates, recentEmailLog } from "@/lib/automations";
import { adminNotifyEmail, emailConfigured, siteUrl } from "@/lib/email/provider";
import { revolutConfigured } from "@/lib/revolut";
import { PageHeader, Panel, StatTile } from "../_components/ui";
import { runDailyNowAction, sendTestEmailAction, toggleAutomationAction } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin — Automations" };

const TEST_NOTE: Record<string, string> = {
  sent: "Test email sent — check the inbox.",
  skipped: "Not sent: no email provider is configured yet (see Setup below).",
  failed: "The provider rejected the test email — see the log below for the reason.",
  "no-recipient": "No admin email is configured to receive the test.",
};

const STATUS_CLS: Record<string, string> = {
  sent: "bg-[color:var(--success-bg)] text-[color:var(--success-fg)]",
  skipped: "bg-[color:var(--warning-bg)] text-[color:var(--warning-fg)]",
  failed: "bg-[color:var(--danger-bg)] text-[color:var(--danger-fg)]",
  sending: "bg-cloud text-mute",
};

function Check({ ok, label, hint }: { ok: boolean; label: string; hint: string }) {
  return (
    <li className="flex items-start gap-3 py-2">
      <span className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${ok ? "bg-[color:var(--success-bg)] text-[color:var(--success-fg)]" : "bg-[color:var(--warning-bg)] text-[color:var(--warning-fg)]"}`}>
        {ok ? "✓" : "!"}
      </span>
      <span>
        <span className="block text-sm font-medium text-ink">{label}</span>
        <span className="block text-[12px] leading-relaxed text-faint">{hint}</span>
      </span>
    </li>
  );
}

export default async function AutomationsPage({
  searchParams,
}: {
  searchParams: Promise<{ test?: string; ran?: string }>;
}) {
  const mod = moduleBySlug("automations")!;
  const { test, ran } = await searchParams;
  const [states, log] = await Promise.all([automationStates(), recentEmailLog(60)]);
  const provider = emailConfigured();
  const cron = Boolean(process.env.CRON_SECRET);
  const gateway = revolutConfigured();
  const site = siteUrl();
  const sent = log.filter((l) => l.status === "sent").length;
  const skipped = log.filter((l) => l.status === "skipped").length;
  const failed = log.filter((l) => l.status === "failed").length;

  return (
    <>
      <PageHeader module={mod} />

      {test && <p className="mb-5 text-sm text-ink">{TEST_NOTE[test] ?? `Test result: ${test}`}</p>}
      {ran && (
        <pre className="mb-5 overflow-x-auto rounded-lg border border-line bg-cloud p-3 font-mono text-[11px] text-ink">
          Daily run: {ran}
        </pre>
      )}

      <div className="grid gap-4 sm:grid-cols-4">
        <StatTile label="Automations on" value={Object.values(states).filter(Boolean).length} sub={`of ${AUTOMATIONS.length}`} />
        <StatTile label="Emails sent" value={sent} sub="in the latest 60 log rows" />
        <StatTile label="Skipped" value={skipped} sub="no provider / not sent" />
        <StatTile label="Failed" value={failed} sub="provider errors" />
      </div>

      <div className="mt-6">
        <Panel
          title="Setup"
          right={
            <div className="flex gap-2">
              <form action={sendTestEmailAction}>
                <button type="submit" className="h-9 rounded-md border border-line-strong px-3 text-[12px] font-medium text-ink hover:bg-cloud">
                  Send test email
                </button>
              </form>
              <form action={runDailyNowAction}>
                <button type="submit" className="h-9 rounded-md bg-ink px-3 text-[12px] font-medium text-on-ink hover:opacity-90">
                  Run daily jobs now
                </button>
              </form>
            </div>
          }
        >
          <ul className="divide-y divide-line">
            <Check
              ok={provider}
              label={provider ? "Email provider connected (Resend)" : "Email provider not configured"}
              hint={
                provider
                  ? `Sending as ${process.env.EMAIL_FROM}.`
                  : "Set RESEND_API_KEY and EMAIL_FROM. Until then every email below is logged as “skipped” — nothing is sent and nothing is faked."
              }
            />
            <Check
              ok={cron}
              label={cron ? "Daily schedule armed" : "Daily schedule not armed"}
              hint={
                cron
                  ? "Vercel Cron calls /api/cron/daily once a day (07:00 UTC) with CRON_SECRET."
                  : "Set CRON_SECRET so the daily cron can run the scheduled automations. You can still run them by hand with the button above."
              }
            />
            <Check
              ok={Boolean(site)}
              label={site ? `Store URL for email links: ${site}` : "Store URL unknown"}
              hint="Used for buttons inside emails. Set SITE_URL to your public domain (e.g. https://k0bra.store)."
            />
            <Check
              ok={Boolean(adminNotifyEmail())}
              label={`Team notifications go to ${adminNotifyEmail() ?? "—"}`}
              hint="New-order notices and the daily report. Override with ADMIN_NOTIFY_EMAIL."
            />
            <Check
              ok={gateway}
              label={gateway ? "Payment gateway connected — confirmations are sent on payment" : "No payment gateway — orders are “received”, not paid"}
              hint="With Revolut connected the customer gets one confirmation when the payment webhook marks the order PAID."
            />
          </ul>
        </Panel>
      </div>

      <div className="mt-6">
        <Panel title="Automations">
          <ul className="divide-y divide-line">
            {AUTOMATIONS.map((a) => {
              const on = states[a.key];
              const ready = a.channel === "internal" || provider;
              return (
                <li key={a.key} className="flex flex-wrap items-center justify-between gap-3 py-3.5">
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-ink">
                      {a.title}
                      <span className="rounded-full bg-cloud px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-mute">
                        {a.audience}
                      </span>
                      {a.scheduled && (
                        <span className="rounded-full bg-cloud px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-mute">daily</span>
                      )}
                      {a.marketing && (
                        <span className="rounded-full bg-cloud px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-mute">opt-in only</span>
                      )}
                    </p>
                    <p className="mt-0.5 text-[12px] leading-relaxed text-faint">{a.trigger}</p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${
                      !on ? "bg-cloud text-mute" : ready ? "bg-[color:var(--success-bg)] text-[color:var(--success-fg)]" : "bg-[color:var(--warning-bg)] text-[color:var(--warning-fg)]"
                    }`}
                  >
                    {!on ? "Off" : ready ? "Live" : "Waiting for email provider"}
                  </span>
                  <form action={toggleAutomationAction.bind(null, a.key, !on)}>
                    <button type="submit" className="h-8 rounded-md border border-line-strong px-3 text-[12px] font-medium text-ink hover:bg-cloud">
                      {on ? "Turn off" : "Turn on"}
                    </button>
                  </form>
                </li>
              );
            })}
          </ul>
        </Panel>
      </div>

      <div className="mt-6">
        <Panel title="Email log (latest 60)">
          {log.length === 0 ? (
            <p className="text-sm text-faint">No automated email has been attempted yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-[12px]">
                <thead className="text-faint">
                  <tr>
                    <th className="pb-2 pr-3 font-medium">When (UTC)</th>
                    <th className="pb-2 pr-3 font-medium">Automation</th>
                    <th className="pb-2 pr-3 font-medium">To</th>
                    <th className="pb-2 pr-3 font-medium">Subject</th>
                    <th className="pb-2 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line text-ink">
                  {log.map((l) => (
                    <tr key={l.id}>
                      <td className="whitespace-nowrap py-2 pr-3 font-mono text-[11px] text-mute">
                        {l.createdAt.toISOString().slice(0, 16).replace("T", " ")}
                      </td>
                      <td className="py-2 pr-3">{l.kind}</td>
                      <td className="py-2 pr-3">{l.to}</td>
                      <td className="py-2 pr-3">{l.subject}</td>
                      <td className="py-2">
                        <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${STATUS_CLS[l.status] ?? "bg-cloud text-mute"}`} title={l.error ?? undefined}>
                          {l.status}
                        </span>
                        {l.status === "failed" && l.error && <span className="mt-1 block max-w-[260px] text-[11px] text-faint">{l.error}</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      </div>

      <div className="mt-8 rounded-xl border border-dashed border-line-strong bg-cloud p-5">
        <p className="text-sm font-semibold text-ink">Not built yet — each needs something this store doesn’t have</p>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-[12px] leading-relaxed text-mute">
          <li>Abandoned <em>cart</em> recovery — the bag lives only in the visitor’s browser, so there is no email to write to until checkout.</li>
          <li>Invoices / receipts — legal invoices must come from certified invoicing software (integration required).</li>
          <li>SMS, live carrier tracking, chatbot, back-in-stock alerts, birthday coupons, returns portal — planned next.</li>
        </ul>
      </div>
    </>
  );
}
