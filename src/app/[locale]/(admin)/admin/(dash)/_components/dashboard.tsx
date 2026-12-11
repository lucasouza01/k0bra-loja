import type { ReactNode } from "react";
import Link from "next/link";
import { cn } from "@/lib/cn";
import { STATUS_PT } from "./order-status";

/**
 * Overview-only dashboard widgets — a small, glance-first visual vocabulary
 * (hero action card, sparkline, weekly bars, activity heatmap) so the busiest
 * page in the admin reads at a look instead of needing to be parsed. Every
 * number they draw comes from data already computed server-side; nothing here
 * invents a figure.
 */

/** Tiny inline trend line for a stat tile. */
export function Sparkline({ data, className }: { data: number[]; className?: string }) {
  const W = 72;
  const H = 28;
  if (data.length < 2 || data.every((v) => v === data[0])) return null;
  const max = Math.max(...data, 1);
  const min = Math.min(...data, 0);
  const span = Math.max(1, max - min);
  const step = W / (data.length - 1);
  const pts = data.map((v, i) => `${i * step},${H - ((v - min) / span) * (H - 4) - 2}`).join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className={cn("overflow-visible", className)} aria-hidden>
      <polyline points={pts} fill="none" stroke="var(--accent)" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * The first thing an admin sees: a big, dashed-border action card that names
 * exactly what (if anything) needs attention right now, with one clear CTA —
 * the "Today" card from the reference, repurposed for order triage.
 */
export function ActionHero({
  eyebrow,
  title,
  meta,
  cta,
  secondaryCta,
}: {
  eyebrow: string;
  title: ReactNode;
  meta?: { label: string; value: string }[];
  cta: { label: string; href: string };
  secondaryCta?: { label: string; href: string };
}) {
  return (
    <div className="rounded-[28px] border border-dashed border-line-strong bg-card p-6 admin-shadow sm:p-8">
      <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-faint">{eyebrow}</p>
      <h2 className="mt-3 text-[28px] font-semibold leading-tight tracking-tight text-ink sm:text-[32px]">{title}</h2>

      {meta && meta.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {meta.map((m) => (
            <span
              key={m.label}
              className="inline-flex items-center gap-1.5 rounded-full bg-cloud px-3 py-1.5 text-[12px] text-mute"
            >
              <span className="font-semibold text-ink">{m.value}</span>
              {m.label}
            </span>
          ))}
        </div>
      )}

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Link
          href={cta.href}
          className="inline-flex h-12 items-center justify-center rounded-full bg-ink px-6 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-on-ink transition-colors hover:bg-ink-2"
        >
          {cta.label}
        </Link>
        {secondaryCta && (
          <Link
            href={secondaryCta.href}
            className="inline-flex h-12 items-center justify-center rounded-full border border-line-strong px-6 font-mono text-[11px] uppercase tracking-[0.12em] text-ink transition-colors hover:bg-cloud"
          >
            {secondaryCta.label}
          </Link>
        )}
      </div>
    </div>
  );
}

/** Small daily bar chart with day labels — "this week" at a glance. */
export function WeekBars({ data }: { data: { label: string; value: number }[] }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="flex h-[108px] items-end gap-2">
      {data.map((d, i) => {
        const h = Math.max(4, (d.value / max) * 88);
        const isLast = i === data.length - 1;
        return (
          <div key={`${d.label}-${i}`} className="flex flex-1 flex-col items-center gap-2">
            <div className="flex h-[88px] w-full items-end">
              <div
                className={cn("w-full rounded-md transition-all", isLast ? "bg-[var(--accent)]" : "bg-cloud-2")}
                style={{ height: `${h}px` }}
                title={`${d.label}: ${d.value}`}
              />
            </div>
            <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-faint">{d.label}</span>
          </div>
        );
      })}
    </div>
  );
}

/**
 * GitHub-style activity grid for the last N days: filled cells scale with
 * volume, empty days render as a dashed outline, and today gets a ring — the
 * reference's workout-streak calendar, repurposed for order activity.
 */
export function ActivityHeatmap({ data, columns = 10 }: { data: { label: string; value: number }[]; columns?: number }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const todayIndex = data.length - 1;
  return (
    <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
      {data.map((d, i) => {
        const empty = d.value === 0;
        const intensity = empty ? 0 : 0.28 + 0.72 * (d.value / max);
        const isToday = i === todayIndex;
        return (
          <div
            key={`${d.label}-${i}`}
            title={`${d.label}: ${d.value} encomenda${d.value === 1 ? "" : "s"}`}
            className={cn(
              "aspect-square rounded-md",
              empty ? "border border-dashed border-line-strong" : undefined,
              isToday && "ring-2 ring-[var(--accent)] ring-offset-2 ring-offset-card",
            )}
            style={empty ? undefined : { backgroundColor: `color-mix(in srgb, var(--accent) ${Math.round(intensity * 100)}%, transparent)` }}
          />
        );
      })}
    </div>
  );
}

/** Compact horizontal stacked bar + legend for an order-status breakdown. */
export function StatusSplit({ counts }: { counts: { status: string; count: number; cls: string }[] }) {
  const total = Math.max(1, counts.reduce((s, c) => s + c.count, 0));
  const nonZero = counts.filter((c) => c.count > 0);
  return (
    <div>
      <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-cloud-2">
        {nonZero.map((c) => (
          <div key={c.status} className={c.cls} style={{ width: `${(c.count / total) * 100}%` }} title={`${STATUS_PT[c.status] ?? c.status}: ${c.count}`} />
        ))}
      </div>
      <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2">
        {counts.map((c) => (
          <span key={c.status} className="flex items-center gap-1.5 text-[12px] text-mute">
            <span className={cn("h-2 w-2 rounded-full", c.cls)} aria-hidden />
            {STATUS_PT[c.status] ?? c.status} <span className="font-mono text-ink">{c.count}</span>
          </span>
        ))}
      </div>
    </div>
  );
}
