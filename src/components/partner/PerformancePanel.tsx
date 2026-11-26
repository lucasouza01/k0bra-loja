"use client";

import { useMemo, useState } from "react";
import { cn } from "@/lib/cn";
import {
  PERIODS,
  conversionPct,
  deltaPct,
  fillDays,
  periodRanges,
  sumRange,
  type DailyPoint,
  type PeriodKey,
} from "@/data/affiliate";

export type PerformanceLabels = {
  periods: Record<PeriodKey, string>;
  visits: string;
  conversion: string;
  orders: string;
  commission?: string;
  vsPrev: string;
  perDay: string;
  note?: string;
};

type Metric = { key: string; label: string; value: string; delta: number | null };

/**
 * Period selector (today · yesterday · 7d · 30d · month · all) over a daily
 * series, with a tile per metric (compared with the previous period) and a
 * per-day bar chart. Used on the partner page and in the admin.
 */
export function PerformancePanel({
  series,
  today,
  firstDay,
  labels,
  showMoney = false,
  className,
}: {
  series: DailyPoint[];
  today: string;
  firstDay: string;
  labels: PerformanceLabels;
  showMoney?: boolean;
  className?: string;
}) {
  const [period, setPeriod] = useState<PeriodKey>("7d");
  const { cur, prev } = periodRanges(period, today, firstDay);
  const curT = sumRange(series, cur);
  const prevT = prev ? sumRange(series, prev) : null;
  const days = useMemo(() => fillDays(series, cur), [series, cur.from, cur.to]); // eslint-disable-line react-hooks/exhaustive-deps

  const conv = conversionPct(curT);
  const prevConv = prevT ? conversionPct(prevT) : null;
  const metrics: Metric[] = [
    { key: "visits", label: labels.visits, value: String(curT.visits), delta: prevT ? deltaPct(curT.visits, prevT.visits) : null },
    {
      key: "conversion",
      label: labels.conversion,
      value: conv == null ? "—" : `${conv.toFixed(1)}%`,
      delta: conv != null && prevConv != null ? deltaPct(Math.round(conv * 10), Math.round(prevConv * 10)) : null,
    },
    { key: "orders", label: labels.orders, value: String(curT.orders), delta: prevT ? deltaPct(curT.orders, prevT.orders) : null },
  ];
  if (showMoney && labels.commission) {
    metrics.push({
      key: "commission",
      label: labels.commission,
      value: `€${curT.commissionEur}`,
      delta: prevT ? deltaPct(curT.commissionEur, prevT.commissionEur) : null,
    });
  }

  const maxVisits = Math.max(1, ...days.map((d) => d.visits));
  const maxOrders = Math.max(1, ...days.map((d) => d.orders));

  return (
    <div className={className}>
      <div role="tablist" className="no-scrollbar flex gap-1 overflow-x-auto border-b border-line">
        {PERIODS.map((p) => (
          <button
            key={p}
            type="button"
            role="tab"
            aria-selected={p === period}
            onClick={() => setPeriod(p)}
            className={cn(
              "shrink-0 whitespace-nowrap border-b-2 px-3 py-2.5 font-mono text-[11px] uppercase tracking-[0.12em] transition-colors",
              p === period ? "border-ink text-ink" : "border-transparent text-faint hover:text-ink",
            )}
          >
            {labels.periods[p]}
          </button>
        ))}
      </div>

      <div className={cn("mt-5 grid gap-3", metrics.length === 4 ? "grid-cols-2 lg:grid-cols-4" : "grid-cols-1 sm:grid-cols-3")}>
        {metrics.map((m) => (
          <div key={m.key} className="border border-line bg-card p-4">
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-faint">{m.label}</p>
            <p className="mt-2 text-2xl font-semibold tracking-tight text-ink">{m.value}</p>
            {prev && (
              <p className="mt-1.5 text-[11px] text-faint">
                {m.delta == null ? (
                  "—"
                ) : (
                  <span className={cn(m.delta > 0 && "text-[#067647]", m.delta < 0 && "text-[#b42318]")}>
                    {m.delta > 0 ? "▲" : m.delta < 0 ? "▼" : "•"} {Math.abs(m.delta)}%
                  </span>
                )}{" "}
                {labels.vsPrev}
              </p>
            )}
          </div>
        ))}
      </div>

      <div className="mt-6 border border-line bg-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-faint">{labels.perDay}</p>
          <p className="flex items-center gap-4 text-[11px] text-mute">
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 bg-line-strong/25" aria-hidden /> {labels.visits}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 bg-ink" aria-hidden /> {labels.orders}
            </span>
          </p>
        </div>
        <div className="mt-4 flex h-32 items-end gap-[2px]" aria-hidden>
          {days.map((d) => (
            <div key={d.day} className="group relative flex h-full min-w-0 flex-1 items-end gap-[1px]" title={`${d.day} · ${d.visits} / ${d.orders}`}>
              <div className="w-1/2 bg-line-strong/25" style={{ height: `${(d.visits / maxVisits) * 100}%` }} />
              <div className="w-1/2 bg-ink" style={{ height: `${(d.orders / maxOrders) * 100}%` }} />
            </div>
          ))}
        </div>
        <div className="mt-2 flex justify-between font-mono text-[10px] text-faint">
          <span>{days[0]?.day}</span>
          <span>{days[days.length - 1]?.day}</span>
        </div>
        {labels.note && <p className="mt-4 text-[12px] leading-relaxed text-faint">{labels.note}</p>}
      </div>
    </div>
  );
}
