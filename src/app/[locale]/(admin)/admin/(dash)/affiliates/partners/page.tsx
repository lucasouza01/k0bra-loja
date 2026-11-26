import Link from "next/link";
import { listAffiliatesWithStats } from "@/lib/affiliates";
import { AFFILIATE, nextPayoutDay, dayKey } from "@/data/affiliate";
import { cn } from "@/lib/cn";
import { Panel, StatTile } from "../../_components/ui";
import { CodePicker } from "../_components/CodePicker";
import { createAffiliateAction } from "../actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin — Affiliates · Partners" };

const input =
  "h-9 w-full rounded-md border border-line bg-paper px-2 text-sm text-ink focus:border-[var(--accent)] focus:bg-card focus:outline-none";
const label = "font-mono text-[10px] uppercase tracking-[0.12em] text-faint";

const ERRORS: Record<string, string> = {
  CODE_TAKEN: "That code is already used by another discount.",
  CODE_LENGTH: "Codes need 4–16 letters or numbers.",
  HANDLE: "Enter the Instagram handle.",
};

export default async function PartnersPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const affs = await listAffiliatesWithStats();
  const active = affs.filter((a) => a.active);
  // Ranking: most paid orders first, then visits.
  const ranked = [...affs].sort((a, b) => b.ledger.orders - a.ledger.orders || b.visitsTotal - a.visitsTotal);
  const dueNow = affs.reduce((s, a) => s + a.ledger.dueEur, 0);
  const nextTotal = affs.filter((a) => a.ledger.nextPayout.ready).reduce((s, a) => s + a.ledger.nextPayout.amountEur, 0);

  return (
    <>
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile label="Active partners" value={active.length} sub={`${affs.length - active.length} paused / ended`} />
        <StatTile label="Paid orders" value={affs.reduce((s, a) => s + a.ledger.orders, 0)} sub="with a partner code" />
        <StatTile label="Commission due now" value={`€${dueNow}`} sub={`released after ${AFFILIATE.holdDays} days`} href="/admin/affiliates/payouts" />
        <StatTile label="Next payout" value={`€${nextTotal}`} sub={`on ${nextPayoutDay(dayKey())} · min €${AFFILIATE.minPayoutEur}`} href="/admin/affiliates/payouts" />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[340px_1fr] [&>*]:min-w-0">
        <Panel title="New partner">
          <form action={createAffiliateAction} className="flex flex-col gap-4">
            <label className="flex flex-col gap-1.5">
              <span className={label}>Instagram handle</span>
              <input name="handle" required placeholder="@page.edits" className={input} />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className={label}>Display name (optional)</span>
              <input name="name" placeholder="Page name" className={input} />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className={label}>Language</span>
              <select name="locale" defaultValue="en" className={input}>
                <option value="en">English</option>
                <option value="pt">Português</option>
                <option value="es">Español</option>
                <option value="fr">Français</option>
              </select>
            </label>
            <div className="flex flex-col gap-1.5">
              <span className={label}>Code (easy to remember)</span>
              <CodePicker />
            </div>
            <p className="text-[12px] leading-relaxed text-faint">
              Creates a {AFFILIATE.discountPct}% code, a link that applies it automatically and a private stats page. Usually
              done from a CRM card when a page accepts.
            </p>
            {error && <p className="text-[12px] text-[#b42318]">{ERRORS[error] ?? "Could not create the partner."}</p>}
            <button type="submit" className="h-10 rounded-md bg-ink px-4 text-sm font-medium text-on-ink hover:bg-ink-2">
              Create partner
            </button>
          </form>
        </Panel>

        <Panel title="Ranking">
          {ranked.length === 0 ? (
            <p className="py-10 text-center text-sm text-mute">No partners yet.</p>
          ) : (
            <div className="-mx-5 -my-5 overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead>
                  <tr className="border-b border-line font-mono text-[10px] uppercase tracking-[0.12em] text-faint">
                    <th className="px-5 py-3 font-normal">#</th>
                    <th className="px-3 py-3 font-normal">Partner</th>
                    <th className="px-3 py-3 font-normal">Code</th>
                    <th className="px-3 py-3 text-right font-normal">Visits</th>
                    <th className="px-3 py-3 text-right font-normal">Paid orders</th>
                    <th className="px-3 py-3 text-right font-normal">Conv.</th>
                    <th className="px-3 py-3 text-right font-normal">Earned</th>
                    <th className="px-5 py-3 text-right font-normal">Due</th>
                  </tr>
                </thead>
                <tbody>
                  {ranked.map((a, i) => (
                    <tr key={a.id} className="border-b border-line last:border-0 hover:bg-cloud/60">
                      <td className="px-5 py-3 font-mono text-xs text-faint">{i + 1}</td>
                      <td className="px-3 py-3">
                        <Link href={`/admin/affiliates/partners/${a.id}`} className="font-medium text-ink hover:underline">
                          @{a.handle}
                        </Link>
                        <span
                          className={cn(
                            "ml-2 rounded-full px-2 py-0.5 text-[10px]",
                            a.active ? "bg-[#ecfdf3] text-[#067647]" : "bg-cloud text-mute",
                          )}
                        >
                          {a.active ? (a.termsAcceptedAt ? "active" : "awaiting rules") : a.forfeited ? "ended · fraud" : a.endedReason === "paused" ? "paused" : "ended"}
                        </span>
                      </td>
                      <td className="px-3 py-3 font-mono text-xs text-ink">{a.code}</td>
                      <td className="px-3 py-3 text-right tabular-nums text-ink">{a.visitsTotal}</td>
                      <td className="px-3 py-3 text-right tabular-nums text-ink">{a.ledger.orders}</td>
                      <td className="px-3 py-3 text-right tabular-nums text-ink">
                        {a.visitsTotal ? `${((a.ledger.orders / a.visitsTotal) * 100).toFixed(1)}%` : "—"}
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums text-ink">€{a.ledger.earnedEur}</td>
                      <td className="px-5 py-3 text-right font-medium tabular-nums text-ink">€{a.ledger.dueEur}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      </div>
    </>
  );
}
