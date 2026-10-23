import { formatPrice } from "@/data/catalog";
import { getAnalytics } from "@/lib/analytics";
import { moduleBySlug } from "@/lib/admin-nav";
import { PageHeader, Panel, StatTile } from "../_components/ui";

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
  const a = await getAnalytics();
  const mod = moduleBySlug("analytics")!;

  return (
    <>
      <PageHeader module={mod} />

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
        All figures are aggregated live from real orders. Conversion rate, checkout-abandonment and gross-margin
        reporting need checkout analytics and product cost prices (coming with the Products/Settings modules) and
        are not shown here until that data exists — no estimated or placeholder figures are presented.
      </p>
    </>
  );
}
