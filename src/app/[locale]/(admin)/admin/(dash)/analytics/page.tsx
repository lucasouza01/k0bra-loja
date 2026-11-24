import { formatPrice } from "@/data/catalog";
import { getAnalytics } from "@/lib/analytics";
import { getFunnel, getSources, getLiveVisitors } from "@/lib/analytics-events";
import { moduleBySlug } from "@/lib/admin-nav";
import { PageHeader, Panel, StatTile } from "../_components/ui";
import { AutoRefresh } from "./AutoRefresh";

const FUNNEL_DAYS = 30;

/** Rounded percentage of n over d, as a string like "42%". */
function pct(n: number, d: number): string {
  if (d <= 0) return "0%";
  return `${Math.round((n / d) * 100)}%`;
}

/** Friendly label for where a live visitor currently is. */
function liveStage(path: string | null): string {
  if (!path) return "Browsing";
  if (path.startsWith("/product/")) return "Viewing a product";
  if (path.startsWith("/checkout/complete")) return "Thank-you page";
  if (path.startsWith("/checkout")) return "At checkout";
  if (path === "/" || path === "") return "Home page";
  if (path.startsWith("/account")) return "Account";
  return "Browsing";
}

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin — Analytics" };

function BarList({
  rows,
  unit,
}: {
  rows: { label: string; value: number; display: string }[];
  unit?: string;
}) {
  if (rows.length === 0) {
    return <p className="py-4 text-center font-mono text-[12px] uppercase tracking-[0.12em] text-faint">No data yet</p>;
  }
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.label}>
          <div className="flex items-baseline justify-between gap-3">
            <span className="min-w-0 flex-1 truncate text-sm text-ink">{r.label}</span>
            <span className="font-mono text-[12px] text-mute">
              {r.display}
              {unit ? ` ${unit}` : ""}
            </span>
          </div>
          <div className="mt-1.5 h-1.5 w-full bg-cloud">
            <div className="h-full bg-ink" style={{ width: `${(r.value / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export default async function AnalyticsPage() {
  const [a, funnel, sources, live] = await Promise.all([
    getAnalytics(),
    getFunnel(FUNNEL_DAYS),
    getSources(FUNNEL_DAYS),
    getLiveVisitors(),
  ]);
  const mod = moduleBySlug("analytics")!;

  // Funnel stages, each measured against the top of the funnel (visitors).
  const steps = [
    { label: "Visitors", help: "Anyone who opened the store", count: funnel.visitors },
    { label: "Viewed a product", help: "Opened a product page", count: funnel.product },
    { label: "Added to bag", help: "Put an item in the cart", count: funnel.cart },
    { label: "Reached checkout", help: "Started the checkout", count: funnel.checkout },
    { label: "Purchased", help: "Completed payment", count: funnel.purchase },
  ];
  const liveStages = live.reduce<Record<string, number>>((acc, v) => {
    const s = liveStage(v.path);
    acc[s] = (acc[s] ?? 0) + 1;
    return acc;
  }, {});

  return (
    <>
      <AutoRefresh seconds={20} />
      <PageHeader module={mod} />

      {/* Live + conversion headline */}
      <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-line bg-card p-4">
          <div className="flex items-center gap-2">
            <span className={`h-2.5 w-2.5 rounded-full ${live.length > 0 ? "bg-[#12b76a]" : "bg-line-strong"}`} />
            <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-faint">On the site now</span>
          </div>
          <p className="mt-2 text-3xl font-semibold text-ink">{live.length}</p>
          <p className="mt-1 text-[11px] text-faint">Active in the last 5 min · updates every 20s</p>
        </div>
        <StatTile label={`Conversion (${FUNNEL_DAYS}d)`} value={pct(funnel.purchase, funnel.visitors)} sub="Visitors → purchase" />
        <StatTile label={`Visitors (${FUNNEL_DAYS}d)`} value={funnel.visitors} />
        <StatTile label={`Purchases (${FUNNEL_DAYS}d)`} value={funnel.purchase} />
      </div>

      {/* Funnel */}
      <div className="mb-8 grid gap-5 lg:grid-cols-[1.5fr_1fr]">
        <Panel title={`Conversion funnel · last ${FUNNEL_DAYS} days`}>
          <ul className="space-y-4">
            {steps.map((s, i) => {
              const prev = i === 0 ? s.count : steps[i - 1].count;
              const stepPct = pct(s.count, prev);
              const widthPct = funnel.visitors > 0 ? Math.max(2, (s.count / funnel.visitors) * 100) : 0;
              const dropped = i === 0 ? 0 : Math.max(0, prev - s.count);
              return (
                <li key={s.label}>
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-sm font-semibold text-ink">{s.label}</span>
                    <span className="font-mono text-[12px] text-ink">{s.count.toLocaleString()}</span>
                  </div>
                  <div className="mt-1.5 h-3 w-full rounded bg-cloud">
                    <div className="h-full rounded bg-ink" style={{ width: `${widthPct}%` }} />
                  </div>
                  <div className="mt-1 flex items-center justify-between text-[11px] text-faint">
                    <span>{s.help}</span>
                    {i > 0 && (
                      <span>
                        <span className="text-ink">{stepPct}</span> continued
                        {dropped > 0 ? ` · ${dropped.toLocaleString()} dropped off` : ""}
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="mt-5 border-t border-line pt-3 text-[12px] text-faint">
            Overall conversion: <span className="font-semibold text-ink">{pct(funnel.purchase, funnel.visitors)}</span>{" "}
            of visitors complete a purchase.
          </p>
        </Panel>

        <Panel title="On the site right now">
          {live.length === 0 ? (
            <p className="py-8 text-center font-mono text-[12px] uppercase tracking-[0.12em] text-faint">
              No one on the site right now
            </p>
          ) : (
            <ul className="space-y-3">
              {Object.entries(liveStages)
                .sort((a, b) => b[1] - a[1])
                .map(([stage, n]) => (
                  <li key={stage} className="flex items-center justify-between gap-3">
                    <span className="text-sm text-ink">{stage}</span>
                    <span className="font-mono text-[12px] text-mute">{n}</span>
                  </li>
                ))}
            </ul>
          )}
        </Panel>
      </div>

      {/* Traffic sources */}
      <div className="mb-10">
        <Panel title={`Where visitors come from · last ${FUNNEL_DAYS} days`}>
          {sources.length === 0 ? (
            <p className="py-6 text-center font-mono text-[12px] uppercase tracking-[0.12em] text-faint">No data yet</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[420px] text-sm">
                <thead>
                  <tr className="border-b border-line text-left font-mono text-[10px] uppercase tracking-[0.1em] text-faint">
                    <th className="py-2 pr-4 font-medium">Source</th>
                    <th className="py-2 pr-4 font-medium">Visitors</th>
                    <th className="py-2 pr-4 font-medium">Purchases</th>
                    <th className="py-2 font-medium">Conversion</th>
                  </tr>
                </thead>
                <tbody>
                  {sources.map((s) => (
                    <tr key={s.source} className="border-b border-line last:border-0">
                      <td className="py-2.5 pr-4 text-ink">{s.source}</td>
                      <td className="py-2.5 pr-4 font-mono text-mute">{s.sessions.toLocaleString()}</td>
                      <td className="py-2.5 pr-4 font-mono text-mute">{s.purchases.toLocaleString()}</td>
                      <td className="py-2.5 font-mono text-ink">{pct(s.purchases, s.sessions)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      </div>

      <h2 className="mb-4 font-mono text-[11px] uppercase tracking-[0.14em] text-faint">From orders</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile label="Order value" value={formatPrice(a.orderValueEur)} sub="Unpaid" />
        <StatTile label="Orders" value={a.orderCount} />
        <StatTile label="Units sold" value={a.unitsSold} />
        <StatTile label="Avg. order value" value={formatPrice(a.aovEur)} />
      </div>

      <div className="mt-8 grid gap-5 lg:grid-cols-2">
        <Panel title="Best-selling jerseys">
          <BarList
            unit="units"
            rows={a.topItems.map((t) => ({ label: t.label, value: t.units, display: String(t.units) }))}
          />
        </Panel>
        <Panel title="Sales by team / nation">
          <BarList
            unit="units"
            rows={a.byTeam.map((t) => ({ label: t.label, value: t.units, display: String(t.units) }))}
          />
        </Panel>
        <Panel title="Sales by size">
          <BarList rows={a.bySize.map((s) => ({ label: s.label, value: s.units, display: `${s.units} units` }))} />
        </Panel>
        <Panel title="Order value by country">
          <BarList
            rows={a.byCountry.map((c) => ({ label: c.label, value: c.valueEur, display: formatPrice(c.valueEur) }))}
          />
        </Panel>
      </div>

      <div className="mt-5">
        <Panel title="Orders by status">
          <BarList rows={a.byStatus.map((s) => ({ label: s.status, value: s.count, display: String(s.count) }))} />
        </Panel>
      </div>

      <p className="mt-8 text-[12px] leading-relaxed text-faint">
        The funnel, live visitors and traffic sources above are measured from real first-party page events (no PII);
        the figures in this section are aggregated live from real orders. Nothing here is estimated or placeholder.
      </p>
    </>
  );
}
