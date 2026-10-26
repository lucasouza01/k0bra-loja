import { moduleBySlug } from "@/lib/admin-nav";
import { listDiscounts } from "@/lib/discounts";
import { cn } from "@/lib/cn";
import { PageHeader, Panel, StatTile } from "../_components/ui";
import { createDiscountAction, deleteDiscountAction, toggleDiscountAction } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin — Discounts" };

const input =
  "h-9 rounded-md border border-line bg-paper px-2 text-sm text-ink focus:border-[var(--accent)] focus:bg-card focus:outline-none";

function fmtValue(type: string, value: number): string {
  return type === "percentage" ? `${value}%` : `€${value}`;
}

export default async function DiscountsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const mod = moduleBySlug("discounts")!;
  const discounts = await listDiscounts();
  const active = discounts.filter((d) => d.active).length;

  return (
    <>
      <PageHeader module={mod} />

      <div className="mb-8 grid gap-4 sm:grid-cols-3">
        <StatTile label="Promo codes" value={discounts.length} />
        <StatTile label="Active" value={active} />
        <StatTile label="Disabled" value={discounts.length - active} />
      </div>

      <p className="mb-5 max-w-2xl text-[12px] leading-relaxed text-faint">
        Codes are validated server-side in the cart and again when an order is placed, so the
        recorded total always reflects a genuinely valid code. There is no payment provider
        connected, so no charge is made — the discounted total is the amount a real payment step
        would charge once one is added.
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
                <input name="value" type="number" min="1" required placeholder="10" className={input} />
              </label>
            </div>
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
              {discounts.map((d) => (
                <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <span className="font-mono text-sm font-semibold text-ink">{d.code}</span>
                    <span className="ml-3 font-mono text-[12px] text-mute">{fmtValue(d.type, d.value)} off</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span
                      className={cn(
                        "inline-flex items-center rounded-full px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.08em]",
                        d.active ? "bg-[#ecfdf3] text-[#067647]" : "bg-cloud text-mute",
                      )}
                    >
                      {d.active ? "Active" : "Disabled"}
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
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}
