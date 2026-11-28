import { moduleBySlug } from "@/lib/admin-nav";
import { getPartnerSales, listDiscounts } from "@/lib/discounts";
import { cn } from "@/lib/cn";
import { PageHeader, Panel, StatTile } from "../_components/ui";
import { createDiscountAction, deleteDiscountAction, toggleDiscountAction } from "./actions";
import { CopyLink } from "./CopyLink";

const SITE_URL = (process.env.SITE_URL || process.env.NEXT_PUBLIC_SITE_URL || "https://k0bra.store").replace(/\/$/, "");

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin — Discounts" };

const input =
  "h-9 rounded-md border border-line bg-paper px-2 text-sm text-ink focus:border-[var(--accent)] focus:bg-card focus:outline-none";

function fmtValue(type: string, value: number): string {
  return type === "percentage" ? `${value}%` : `€${value}`;
}

type DiscountRow = Awaited<ReturnType<typeof listDiscounts>>[number];

/** The headline value of a code, accounting for free shipping. */
function valueLabel(d: DiscountRow): string {
  const money = fmtValue(d.type, d.value);
  if (d.freeShipping && d.value <= 0) return "Free shipping";
  if (d.freeShipping) return `${money} + free shipping`;
  return `${money} off`;
}

/** Human-readable conditions attached to a code (min spend, usage, expiry). */
function conditionsOf(d: DiscountRow): string[] {
  const parts: string[] = [];
  if (d.minSubtotalEur) parts.push(`min €${d.minSubtotalEur}`);
  if (d.maxUses != null) parts.push(`${d.usedCount}/${d.maxUses} used`);
  else if (d.usedCount > 0) parts.push(`${d.usedCount} used`);
  if (d.endsAt) parts.push(`ends ${new Date(d.endsAt).toISOString().slice(0, 10)}`);
  return parts;
}

/** Effective status: a code can be Active but expired or used up. */
function statusOf(d: DiscountRow, now = Date.now()): { label: string; ok: boolean } {
  if (!d.active) return { label: "Disabled", ok: false };
  if (d.endsAt && now >= new Date(d.endsAt).getTime()) return { label: "Expired", ok: false };
  if (d.maxUses != null && d.usedCount >= d.maxUses) return { label: "Used up", ok: false };
  return { label: "Active", ok: true };
}

export default async function DiscountsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const mod = moduleBySlug("discounts")!;
  const discounts = await listDiscounts();
  const sales = await getPartnerSales(discounts);
  const owedThisMonth = [...sales.values()].reduce((n, r) => n + r.commissionThisMonthEur, 0);
  const active = discounts.filter((d) => statusOf(d).ok).length;

  return (
    <>
      <PageHeader module={mod} />

      <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile label="Promo codes" value={discounts.length} />
        <StatTile label="Active" value={active} />
        <StatTile label="Disabled" value={discounts.length - active} />
        <StatTile label="Partner commission · this month" value={`€${owedThisMonth}`} />
      </div>

      <p className="mb-5 max-w-2xl text-[12px] leading-relaxed text-faint">
        Codes are validated server-side in the cart and again when an order is placed, so the
        recorded total always reflects a genuinely valid code. Every code also has a{" "}
        <strong className="font-semibold text-mute">partner link</strong> ({SITE_URL}/?ref=CODE) that
        applies it to the bag automatically. For partner codes, set a commission per order: only
        paid orders (Paid → Delivered) count — pending, cancelled, refunded and DEMO orders never do.
      </p>

      <div className="grid gap-5 lg:grid-cols-[360px_1fr]">
        {/* Create */}
        <Panel title="New promo code">
          <form action={createDiscountAction} className="flex flex-col gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-faint">Code</span>
              <input name="code" required placeholder="WELCOME10" className={cn(input, "uppercase")} />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1.5">
                <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-faint">Type</span>
                <select name="type" className={input} defaultValue="percentage">
                  <option value="percentage">Percentage %</option>
                  <option value="flat">Flat €</option>
                </select>
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-faint">Value</span>
                <input name="value" type="number" min="0" placeholder="10" className={input} />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1.5">
                <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-faint">Min. subtotal €</span>
                <input name="minSubtotalEur" type="number" min="1" placeholder="none" className={input} />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-faint">Max uses</span>
                <input name="maxUses" type="number" min="1" placeholder="unlimited" className={input} />
              </label>
            </div>
            <label className="flex flex-col gap-1.5">
              <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-faint">
                Partner commission € per order (optional)
              </span>
              <input name="commissionEur" type="number" min="1" placeholder="e.g. 8" className={input} />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-faint">Expiry date (optional)</span>
              <input name="endsAt" type="date" className={input} />
            </label>
            <label className="flex items-center gap-2.5">
              <input name="freeShipping" type="checkbox" className="h-4 w-4 accent-[var(--accent)]" />
              <span className="text-[13px] text-ink">Also give free shipping</span>
            </label>
            {error && (
              <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-[#b42318]">
                {error === "duplicate" ? "That code already exists." : "Enter a code and a value above 0."}
              </p>
            )}
            <button
              type="submit"
              className="h-10 rounded-md bg-ink px-4 font-mono text-[11px] uppercase tracking-[0.1em] text-on-ink transition-colors hover:bg-ink-2"
            >
              Create code
            </button>
          </form>
        </Panel>

        {/* List */}
        <Panel title="Promo codes">
          {discounts.length === 0 ? (
            <p className="py-8 text-center text-sm text-faint">No promo codes yet — create one on the left.</p>
          ) : (
            <ul className="divide-y divide-line">
              {discounts.map((d) => {
                const status = statusOf(d);
                const conditions = conditionsOf(d);
                const s = sales.get(d.code);
                return (
                <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <div>
                      <span className="font-mono text-sm font-semibold text-ink">{d.code}</span>
                      <span className="ml-3 font-mono text-[12px] text-mute">{valueLabel(d)}</span>
                    </div>
                    {conditions.length > 0 && (
                      <p className="mt-0.5 font-mono text-[11px] text-faint">{conditions.join(" · ")}</p>
                    )}
                    {(d.commissionEur || s) && (
                      <p className="mt-0.5 font-mono text-[11px] text-ink">
                        {s?.orders ?? 0} paid {(s?.orders ?? 0) === 1 ? "order" : "orders"} · €{s?.revenueEur ?? 0} sales
                        {d.commissionEur ? (
                          <>
                            {" "}· €{d.commissionEur}/order → owed €{s?.commissionThisMonthEur ?? 0} this month
                            (€{s?.commissionEur ?? 0} all time)
                          </>
                        ) : null}
                      </p>
                    )}
                    <CopyLink url={`${SITE_URL}/?ref=${encodeURIComponent(d.code)}`} />
                  </div>
                  <div className="flex items-center gap-3">
                    <span
                      className={cn(
                        "inline-flex items-center rounded-full px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.08em]",
                        status.ok ? "bg-[#ecfdf3] text-[#067647]" : "bg-cloud text-mute",
                      )}
                    >
                      {status.label}
                    </span>
                    <form action={toggleDiscountAction.bind(null, d.id, !d.active)}>
                      <button
                        type="submit"
                        className="h-8 rounded-md border border-line px-3 font-mono text-[10px] uppercase tracking-[0.1em] text-ink transition-colors hover:bg-cloud"
                      >
                        {d.active ? "Turn off" : "Turn on"}
                      </button>
                    </form>
                    <form action={deleteDiscountAction.bind(null, d.id)}>
                      <button
                        type="submit"
                        className="h-8 rounded-md border border-line px-3 font-mono text-[10px] uppercase tracking-[0.1em] text-[#b42318] transition-colors hover:bg-[#fef3f2]"
                      >
                        Delete
                      </button>
                    </form>
                  </div>
                </li>
                );
              })}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}
