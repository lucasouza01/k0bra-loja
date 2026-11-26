import Link from "next/link";
import { notFound } from "next/navigation";
import { getAffiliateDetail, partnerLink, refLink } from "@/lib/affiliates";
import { welcomeTemplate } from "@/lib/outreach-text";
import { AFFILIATE, PERIODS, type PeriodKey } from "@/data/affiliate";
import { CopyButton } from "@/components/partner/CopyButton";
import { PerformancePanel } from "@/components/partner/PerformancePanel";
import { Panel, StatTile } from "../../../_components/ui";
import { deletePayoutAction, recordPayoutAction, setAffiliateStateAction, updateAffiliateAction } from "../../actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin — Affiliates · Partner" };

const input =
  "h-9 w-full rounded-md border border-line bg-paper px-2 text-sm text-ink focus:border-[var(--accent)] focus:bg-card focus:outline-none";
const label = "font-mono text-[10px] uppercase tracking-[0.12em] text-faint";
const btn = "h-9 rounded-md border border-line px-3 text-[12px] text-ink hover:bg-cloud";
const copyCls = "h-8 rounded-md border-line px-3 text-[11px]";

const PERIOD_LABEL: Record<PeriodKey, string> = {
  today: "Today", yesterday: "Yesterday", "7d": "7 days", "30d": "30 days", month: "This month", all: "All time",
};

export default async function PartnerDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ welcome?: string }>;
}) {
  const { id } = await params;
  const { welcome } = await searchParams;
  const d = await getAffiliateDetail(id);
  if (!d) notFound();
  const { affiliate: a, ledger } = d;
  const link = refLink(a.code);
  const page = partnerLink(a.token, a.locale);
  const welcomeText = await welcomeTemplate(a.locale, { handle: a.handle, code: a.code, link, partner: page });
  const status = a.active ? (a.termsAcceptedAt ? "Active" : "Active · awaiting rules acceptance") : a.forfeited ? "Ended for fraud — unpaid commission void" : a.endedReason === "paused" ? "Paused — code disabled" : "Ended — code disabled";

  return (
    <>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link href="/admin/affiliates/partners" className="text-[12px] text-mute hover:text-ink">← Partners</Link>
          <h2 className="mt-1 text-xl font-semibold text-ink">
            @{a.handle} <span className="ml-2 font-mono text-sm text-mute">{a.code}</span>
          </h2>
          <p className="mt-1 text-[13px] text-mute">
            {status} ·{" "}
            <a href={`https://instagram.com/${a.handle}`} target="_blank" rel="noreferrer" className="underline">
              Instagram
            </a>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {a.active ? (
            <>
              <form action={setAffiliateStateAction.bind(null, a.id, "paused", "paused")}><button className={btn}>Pause</button></form>
              <form action={setAffiliateStateAction.bind(null, a.id, "ended", "ended")}><button className={btn}>End partnership</button></form>
              <form action={setAffiliateStateAction.bind(null, a.id, "fraud", "fraud")}>
                <button className={`${btn} text-[#b42318]`}>End · fraud</button>
              </form>
            </>
          ) : (
            <form action={setAffiliateStateAction.bind(null, a.id, "active", "")}><button className={btn}>Reactivate</button></form>
          )}
        </div>
      </div>

      <Panel
        title={welcome ? "Partner created — send this welcome message" : "Welcome message"}
        right={<CopyButton text={welcomeText} label="Copy" done="Copied" className={copyCls} />}
      >
        <p className="whitespace-pre-line text-sm leading-relaxed text-ink">{welcomeText}</p>
        <div className="mt-4 grid gap-3 border-t border-line pt-4 sm:grid-cols-2">
          <div className="flex items-center justify-between gap-3">
            <span className="min-w-0 truncate font-mono text-[12px] text-mute">{link}</span>
            <CopyButton text={link} label="Copy link" done="Copied" className={copyCls} />
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="min-w-0 truncate font-mono text-[12px] text-mute">{page}</span>
            <CopyButton text={page} label="Copy page" done="Copied" className={copyCls} />
          </div>
        </div>
      </Panel>

      <div className="my-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile label="Paid orders" value={ledger.orders} sub={`€${ledger.earnedEur} earned in total`} />
        <StatTile label="Pending" value={`€${ledger.pendingEur}`} sub={`${ledger.pendingOrders} within ${AFFILIATE.holdDays} days of payment`} />
        <StatTile label="Due now" value={`€${ledger.dueEur}`} sub={`€${ledger.releasedEur} released − €${ledger.paidOutEur} paid`} />
        <StatTile
          label="Next payout"
          value={ledger.nextPayout.ready ? `€${ledger.nextPayout.amountEur}` : "—"}
          sub={ledger.nextPayout.ready ? `on ${ledger.nextPayout.date}` : `below €${AFFILIATE.minPayoutEur} minimum`}
        />
      </div>

      <Panel title="Performance">
        <PerformancePanel
          series={d.series}
          today={d.today}
          firstDay={d.firstDay}
          showMoney
          labels={{
            periods: Object.fromEntries(PERIODS.map((p) => [p, PERIOD_LABEL[p]])) as Record<PeriodKey, string>,
            visits: "Link visits",
            conversion: "Conversion",
            orders: "Paid orders",
            commission: "Commission",
            vsPrev: "vs previous period",
            perDay: "Per day",
          }}
        />
      </Panel>

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <Panel title="Payouts">
          <p className="mb-3 text-[13px] text-mute">
            {a.payoutMethod ? (
              <>
                Pay to: <span className="font-medium text-ink">{a.payoutMethod.toUpperCase()}</span> ·{" "}
                <span className="font-mono text-ink">{a.payoutDetails}</span>
              </>
            ) : (
              <span className="text-[#b54708]">The partner hasn&apos;t added payment details yet (they do it on their page).</span>
            )}
          </p>
          <form action={recordPayoutAction.bind(null, a.id)} className="flex flex-wrap items-end gap-2">
            <label className="flex flex-col gap-1.5">
              <span className={label}>Amount €</span>
              <input name="amount" type="number" min="1" max={ledger.dueEur || undefined} defaultValue={ledger.dueEur || ""} className={`${input} w-28`} />
            </label>
            <label className="flex min-w-0 flex-1 flex-col gap-1.5">
              <span className={label}>Note</span>
              <input name="note" placeholder="Revolut ref…" className={input} />
            </label>
            <button disabled={ledger.dueEur <= 0} className="h-9 rounded-md bg-ink px-4 text-sm text-on-ink hover:bg-ink-2 disabled:opacity-40">
              Mark paid
            </button>
          </form>
          <ul className="mt-4 divide-y divide-line">
            {a.payouts.length === 0 && <li className="py-3 text-[13px] text-faint">No payouts yet.</li>}
            {a.payouts.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 py-2.5 text-[13px]">
                <span className="text-mute">{p.paidAt.toISOString().slice(0, 10)}{p.note ? ` · ${p.note}` : ""}</span>
                <span className="flex items-center gap-3">
                  <span className="font-medium tabular-nums text-ink">€{p.amountEur}</span>
                  <form action={deletePayoutAction.bind(null, p.id)}>
                    <button className="text-[11px] text-faint hover:text-[#b42318]">undo</button>
                  </form>
                </span>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title="Partner details">
          <form action={updateAffiliateAction.bind(null, a.id)} className="flex flex-col gap-4">
            <label className="flex flex-col gap-1.5">
              <span className={label}>Their own email (orders from it earn no commission)</span>
              <input name="email" type="email" defaultValue={a.email ?? ""} className={input} />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1.5">
                <span className={label}>Display name</span>
                <input name="name" defaultValue={a.name} className={input} />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className={label}>Language</span>
                <select name="locale" defaultValue={a.locale} className={input}>
                  <option value="en">English</option>
                  <option value="pt">Português</option>
                  <option value="es">Español</option>
                  <option value="fr">Français</option>
                </select>
              </label>
            </div>
            <button className="h-9 self-start rounded-md border border-line px-4 text-sm text-ink hover:bg-cloud">Save</button>
          </form>
        </Panel>
      </div>
    </>
  );
}
