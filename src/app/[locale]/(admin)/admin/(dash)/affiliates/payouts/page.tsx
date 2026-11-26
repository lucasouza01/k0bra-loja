import Link from "next/link";
import { listAffiliatesWithStats } from "@/lib/affiliates";
import { AFFILIATE, dayKey, nextPayoutDay } from "@/data/affiliate";
import { Panel, StatTile } from "../../_components/ui";
import { recordPayoutAction } from "../actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin — Affiliates · Payouts" };

export default async function PayoutsPage() {
  const affs = await listAffiliatesWithStats();
  const date = nextPayoutDay(dayKey());
  const owed = affs.filter((a) => a.ledger.dueEur > 0).sort((a, b) => b.ledger.dueEur - a.ledger.dueEur);
  const ready = owed.filter((a) => a.ledger.dueEur >= AFFILIATE.minPayoutEur);
  const history = affs
    .flatMap((a) => a.payouts.map((p) => ({ ...p, handle: a.handle, affId: a.id })))
    .sort((x, y) => y.paidAt.getTime() - x.paidAt.getTime())
    .slice(0, 30);

  return (
    <>
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatTile label="Payout day" value={date} sub={`day ${AFFILIATE.payoutDay} of each month`} />
        <StatTile label="To pay now" value={`€${ready.reduce((s, a) => s + a.ledger.dueEur, 0)}`} sub={`${ready.length} partners at or above €${AFFILIATE.minPayoutEur}`} />
        <StatTile label="Building up" value={`€${owed.filter((a) => a.ledger.dueEur < AFFILIATE.minPayoutEur).reduce((s, a) => s + a.ledger.dueEur, 0)}`} sub="below the minimum — rolls over" />
      </div>

      <p className="mb-5 max-w-3xl text-[12px] leading-relaxed text-faint">
        €{AFFILIATE.commissionEur} per paid order with a partner code, released {AFFILIATE.holdDays} days after payment.
        Cancelled or refunded orders drop out automatically. Pay outside the store (Revolut, bank…) and then mark it paid here —
        nothing is sent or charged from this page.
      </p>

      <Panel title="Due now">
        {owed.length === 0 ? (
          <p className="py-8 text-center text-sm text-mute">Nothing due.</p>
        ) : (
          <div className="-mx-5 -my-5 overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead>
                <tr className="border-b border-line font-mono text-[10px] uppercase tracking-[0.12em] text-faint">
                  <th className="px-5 py-3 font-normal">Partner</th>
                  <th className="px-3 py-3 font-normal">Pay to</th>
                  <th className="px-3 py-3 text-right font-normal">Due</th>
                  <th className="px-5 py-3 text-right font-normal" />
                </tr>
              </thead>
              <tbody>
                {owed.map((a) => (
                  <tr key={a.id} className="border-b border-line last:border-0">
                    <td className="px-5 py-3">
                      <Link href={`/admin/affiliates/partners/${a.id}`} className="font-medium text-ink hover:underline">@{a.handle}</Link>
                      <span className="ml-2 font-mono text-[11px] text-faint">{a.code}</span>
                    </td>
                    <td className="px-3 py-3 text-[13px]">
                      {a.payoutMethod ? (
                        <span className="font-mono text-ink">{a.payoutMethod.toUpperCase()} · {a.payoutDetails}</span>
                      ) : (
                        <span className="rounded-full bg-[#fff8eb] px-2 py-0.5 text-[11px] text-[#b54708]">missing payment details</span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-right font-medium tabular-nums text-ink">
                      €{a.ledger.dueEur}
                      {a.ledger.dueEur < AFFILIATE.minPayoutEur && <span className="ml-1 text-[11px] font-normal text-faint">(below min)</span>}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <form action={recordPayoutAction.bind(null, a.id)}>
                        <input type="hidden" name="amount" value={a.ledger.dueEur} />
                        <button className="h-8 rounded-md bg-ink px-3 text-[12px] text-on-ink hover:bg-ink-2">Mark €{a.ledger.dueEur} paid</button>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <div className="mt-6">
        <Panel title="Recent payouts">
          {history.length === 0 ? (
            <p className="py-6 text-center text-sm text-mute">No payouts recorded yet.</p>
          ) : (
            <ul className="divide-y divide-line">
              {history.map((p) => (
                <li key={p.id} className="flex items-center justify-between py-2.5 text-[13px]">
                  <span>
                    <Link href={`/admin/affiliates/partners/${p.affId}`} className="text-ink hover:underline">@{p.handle}</Link>
                    <span className="ml-2 text-faint">{p.paidAt.toISOString().slice(0, 10)}{p.note ? ` · ${p.note}` : ""}</span>
                  </span>
                  <span className="font-medium tabular-nums text-ink">€{p.amountEur}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}
