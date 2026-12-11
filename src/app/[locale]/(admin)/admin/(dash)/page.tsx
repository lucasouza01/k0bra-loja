import Link from "next/link";
import { formatPrice, orderTotalEur } from "@/data/catalog";
import { countWithoutPhoto, countLowStock, countOutOfStock } from "@/lib/products";
import { countReviewsToPublish } from "@/lib/reviews";
import { getOverviewStats, getOrdersTimeseries } from "@/lib/analytics";
import { moduleBySlug } from "@/lib/admin-nav";
import { PageHeader, Panel, StatTile } from "./_components/ui";
import { ActionHero, ActivityHeatmap, StatusSplit, WeekBars } from "./_components/dashboard";
import { OrdersChart } from "./_components/OrdersChart";
import { OrderStatusTag } from "./_components/order-status";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin — Resumo" };

const QUICK = [
  { href: "/admin/products/new", label: "Novo produto", primary: true },
  { href: "/admin/orders", label: "Encomendas" },
  { href: "/admin/inventory", label: "Stock" },
];

/** seg/ter/… from a YYYY-MM-DD bucket, for the weekly bar chart's day labels. */
function weekdayLetter(dateISO: string): string {
  return new Date(`${dateISO}T00:00:00Z`).toLocaleDateString("pt-PT", { weekday: "short", timeZone: "UTC" }).slice(0, 3).replace(".", "");
}

/** Period-over-period change as a StatTile delta chip; handles a zero baseline. */
function weekDelta(current: number, previous: number): { text: string; dir: "up" | "down" | "flat" } {
  if (previous === 0) {
    if (current === 0) return { text: "–", dir: "flat" };
    return { text: "Novo", dir: "up" };
  }
  const pct = Math.round(((current - previous) / previous) * 100);
  if (pct === 0) return { text: "±0%", dir: "flat" };
  return { text: `${pct > 0 ? "+" : ""}${pct}%`, dir: pct > 0 ? "up" : "down" };
}

const STATUS_BAR_CLS: Record<string, string> = {
  PENDING: "bg-[color:var(--warning-fg)]",
  PROCESSING: "bg-[var(--accent)]",
  SHIPPED: "bg-[var(--accent)]",
  PAID: "bg-[color:var(--success-fg)]",
  DELIVERED: "bg-[color:var(--success-fg)]",
  CANCELLED: "bg-[color:var(--danger-fg)]",
  REFUNDED: "bg-[color:var(--danger-fg)]",
};

export default async function OverviewPage() {
  const [stats, series, lowStock, outOfStock, reviewsToPublish, noPhoto] = await Promise.all([
    getOverviewStats(),
    getOrdersTimeseries(30),
    countLowStock(),
    countOutOfStock(),
    countReviewsToPublish(),
    countWithoutPhoto(),
  ]);
  const mod = moduleBySlug("")!;
  const maxUnits = Math.max(1, ...stats.topItems.map((t) => t.units));

  // Week-over-week comparison, derived from the same 30-day series (no extra query).
  const last7 = series.slice(-7);
  const prev7 = series.slice(-14, -7);
  const last7Orders = last7.reduce((s, d) => s + d.orders, 0);
  const prev7Orders = prev7.reduce((s, d) => s + d.orders, 0);
  const last7Value = last7.reduce((s, d) => s + d.valueEur, 0);
  const prev7Value = prev7.reduce((s, d) => s + d.valueEur, 0);

  const weekBars = last7.map((d) => ({ label: weekdayLetter(d.date), value: d.orders }));
  const heatmap = series.map((d) => ({ label: d.label, value: d.orders }));

  const statusCounts = stats.statusCounts.sort((a, b) => b.count - a.count);
  const today = series.at(-1) ?? { orders: 0, valueEur: 0 };
  const yesterday = series.at(-2) ?? { orders: 0, valueEur: 0 };
  const orders30 = series.reduce((s, d) => s + d.orders, 0);
  const value30 = Math.round(series.reduce((s, d) => s + d.valueEur, 0) * 100) / 100;
  const activeDays = series.filter((d) => d.orders > 0).length;

  // The admin's to-do list: every line links straight to where it gets done.
  const todo = [
    { label: "Encomendas por enviar", n: stats.pending, href: "/admin/orders?f=tofulfil", urgent: true },
    { label: "Checkouts por pagar", n: stats.unpaidCount, href: "/admin/orders?view=unpaid" },
    { label: "Avaliações por publicar", n: reviewsToPublish, href: "/admin/reviews" },
    { label: "Sem stock", n: outOfStock, href: "/admin/inventory" },
    { label: "Stock baixo (≤12)", n: lowStock, href: "/admin/inventory" },
    { label: "Produtos sem foto", n: noPhoto, href: "/admin/products?photos=0" },
  ];

  return (
    <>
      <PageHeader
        module={mod}
        action={
          <div className="hidden gap-2 sm:flex">
            {QUICK.map((q) => (
              <Link
                key={q.href}
                href={q.href}
                className={
                  q.primary
                    ? "rounded-full bg-[var(--accent)] px-4 py-2 font-mono text-[11px] uppercase tracking-[0.1em] text-[color:var(--accent-ink)] transition-colors hover:bg-[var(--accent-600)]"
                    : "rounded-full border border-line px-4 py-2 font-mono text-[11px] uppercase tracking-[0.1em] text-ink transition-colors hover:bg-cloud"
                }
              >
                {q.label}
              </Link>
            ))}
          </div>
        }
      />

      {/* Today at a glance, compared with yesterday. */}
      <h2 className="mb-3 font-mono text-[11px] uppercase tracking-[0.14em] text-faint">Hoje</h2>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatTile label="Encomendas" value={today.orders} sub={`Ontem: ${yesterday.orders}`} delta={weekDelta(today.orders, yesterday.orders)} href="/admin/orders" />
        <StatTile label="Receita" value={formatPrice(today.valueEur)} sub={`Ontem: ${formatPrice(yesterday.valueEur)}`} delta={weekDelta(today.valueEur, yesterday.valueEur)} />
        <StatTile label="Por pagar" value={stats.unpaidToday} sub="Checkouts de hoje sem pagamento" href="/admin/orders?view=unpaid" />
        <StatTile label="Por enviar" value={stats.pending} sub="Pagas, ainda não enviadas" href="/admin/orders?f=tofulfil" />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <ActionHero
            eyebrow={stats.pending > 0 ? "Precisa de ti" : "Tudo em dia"}
            title={
              stats.pending > 0
                ? `${stats.pending} encomenda${stats.pending === 1 ? "" : "s"} paga${stats.pending === 1 ? "" : "s"} por enviar`
                : "Nada à tua espera agora"
            }
            meta={[
              { label: "encomendas pagas · 30 dias", value: String(orders30) },
              { label: "recebido · 30 dias", value: formatPrice(value30) },
            ]}
            cta={{ label: stats.pending > 0 ? "Tratar encomendas" : "Ver encomendas", href: stats.pending > 0 ? "/admin/orders?f=tofulfil" : "/admin/orders" }}
            secondaryCta={{ label: "Novo produto", href: "/admin/products/new" }}
          />
        </div>
        <Panel title="Por fazer">
          <ul className="-my-2 divide-y divide-line">
            {todo.map((t) => (
              <li key={t.label}>
                <Link href={t.href} className="group flex items-center justify-between gap-3 py-2.5">
                  <span className={t.n ? "text-[13px] text-ink group-hover:text-[color:var(--accent)]" : "text-[13px] text-faint"}>{t.label}</span>
                  {t.n ? (
                    <span
                      className={
                        t.urgent
                          ? "rounded-full bg-[color:var(--warning-bg)] px-2.5 py-0.5 font-mono text-[12px] tabular-nums text-[color:var(--warning-fg)]"
                          : "rounded-full bg-cloud-2 px-2.5 py-0.5 font-mono text-[12px] tabular-nums text-ink"
                      }
                    >
                      {t.n}
                    </span>
                  ) : (
                    <span className="font-mono text-[12px] text-[color:var(--success-fg)]" aria-label="feito">
                      ✓
                    </span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      {/* All-time totals. */}
      <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatTile
          label="Receita total"
          value={formatPrice(stats.revenueEur)}
          sub={`${stats.paidCount} encomenda${stats.paidCount === 1 ? "" : "s"} paga${stats.paidCount === 1 ? "" : "s"} · com portes, após descontos`}
          delta={weekDelta(last7Value, prev7Value)}
        />
        <StatTile label="Encomendas" value={stats.orderCount} sub="Só pagas · vs semana anterior" href="/admin/orders" delta={weekDelta(last7Orders, prev7Orders)} />
        <StatTile label="Valor médio" value={formatPrice(stats.aovEur)} sub="Receita ÷ encomendas pagas" />
        <StatTile label="Unidades vendidas" value={stats.unitsSold} sub="De encomendas pagas" />
      </div>

      {/* Glance row: this week, the last 30 days, and the status mix. */}
      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <Panel title="Esta semana">
          <p className="mb-4 font-mono text-[11px] uppercase tracking-[0.1em] text-faint">{last7Orders} encomendas pagas</p>
          <WeekBars data={weekBars} />
        </Panel>
        <Panel title="Últimos 30 dias">
          <p className="mb-4 font-mono text-[11px] uppercase tracking-[0.1em] text-faint">
            {activeDays} dia{activeDays === 1 ? "" : "s"} com vendas
          </p>
          <ActivityHeatmap data={heatmap} />
        </Panel>
        <Panel title="Encomendas por estado">
          {stats.orderCount === 0 ? (
            <p className="py-6 text-center font-mono text-[12px] uppercase tracking-[0.12em] text-faint">Ainda sem encomendas</p>
          ) : (
            <StatusSplit counts={statusCounts.map((s) => ({ status: s.status, count: s.count, cls: STATUS_BAR_CLS[s.status] ?? "bg-cloud-2" }))} />
          )}
        </Panel>
      </div>

      {/* Chart */}
      <div className="mt-4">
        <Panel
          title="Receita recebida — 30 dias"
          right={
            <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-faint">
              {orders30} encomendas · {formatPrice(value30)}
            </span>
          }
        >
          <OrdersChart data={series} />
        </Panel>
      </div>

      {/* Recent orders + best sellers */}
      <div className="mt-4 grid gap-4 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <Panel
            title="Últimas encomendas"
            right={
              <Link href="/admin/orders" className="font-mono text-[11px] uppercase tracking-[0.1em] text-mute hover:text-[color:var(--accent)]">
                Ver todas →
              </Link>
            }
          >
            {stats.recent.length === 0 ? (
              <p className="py-6 text-center font-mono text-[12px] uppercase tracking-[0.12em] text-faint">Ainda sem encomendas</p>
            ) : (
              <div className="-mx-5 -mb-5 overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-line text-left font-mono text-[10px] uppercase tracking-[0.12em] text-faint">
                      <th className="px-5 py-2.5 font-normal">Encomenda</th>
                      <th className="hidden px-3 py-2.5 font-normal sm:table-cell">Cliente</th>
                      <th className="px-3 py-2.5 font-normal">Estado</th>
                      <th className="px-5 py-2.5 text-right font-normal">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {stats.recent.map((o) => (
                      <tr key={o.id} className="transition-colors hover:bg-cloud">
                        <td className="px-5 py-3">
                          <Link href={`/admin/orders/${o.id}`} className="font-mono text-[13px] text-ink hover:text-[color:var(--accent)]">
                            {o.orderNumber}
                          </Link>
                        </td>
                        <td className="hidden max-w-[180px] truncate px-3 py-3 text-mute sm:table-cell">
                          {o.firstName} {o.lastName}
                        </td>
                        <td className="px-3 py-3">
                          <OrderStatusTag status={o.status} />
                        </td>
                        <td className="px-5 py-3 text-right font-mono text-ink">{formatPrice(orderTotalEur(o))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        </div>

        <div className="lg:col-span-2">
          <Panel
            title="Mais vendidos"
            right={
              <Link href="/admin/analytics" className="font-mono text-[11px] uppercase tracking-[0.1em] text-mute hover:text-[color:var(--accent)]">
                Análise →
              </Link>
            }
          >
            {stats.topItems.length === 0 ? (
              <p className="py-6 text-center font-mono text-[12px] uppercase tracking-[0.12em] text-faint">Ainda sem vendas</p>
            ) : (
              <ul className="space-y-3.5">
                {stats.topItems.map((t, i) => (
                  <li key={t.label}>
                    <div className="flex items-center justify-between gap-3">
                      <span className="flex min-w-0 items-center gap-2">
                        <span className="font-mono text-[11px] tabular-nums text-faint">{i + 1}</span>
                        <span className="truncate text-[13px] text-ink">{t.label}</span>
                      </span>
                      <span className="shrink-0 font-mono text-[12px] text-mute">{t.units}×</span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-cloud-2">
                      <div className="h-full rounded-full bg-[var(--accent)]" style={{ width: `${(t.units / maxUnits) * 100}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>

      <p className="mt-7 text-[12px] leading-relaxed text-faint">
        Números calculados a partir das encomendas reais na base de dados — nada é estimado.
      </p>
    </>
  );
}
