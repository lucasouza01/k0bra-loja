import type { ReactNode } from "react";
import Link from "next/link";
import { cn } from "@/lib/cn";

/**
 * Admin → Redes sociais dashboard, after the owner's dark reference (Dec 2026):
 * stat cards (one glossy orange), a week heat-map of the posting slots, today's
 * timeline, and the queue as a checklist with a status bar on the right.
 * On wide screens the whole thing is the window's height (two columns that
 * scroll on their own); on phones the cards stack: stats → new post → queue →
 * week → today → extras. Theme tokens: `.social-x` in globals.css.
 */

// ── layout ────────────────────────────────────────────────────────────────
export const DASH = cn(
  "flex flex-col gap-3 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(300px,370px)] lg:h-[calc(100dvh-9.4rem)]",
);
const FIT = "lg:relative lg:min-h-0 lg:overflow-y-auto lg:overscroll-contain sx-scroll";
export const DASH_LEFT = cn("contents lg:flex lg:flex-col lg:gap-3 lg:pr-1", FIT);
export const DASH_RIGHT = cn("order-2 flex min-w-0 flex-col gap-3 lg:order-none", FIT);
/** New post + week side by side on xl. */
export const DASH_ROW = "contents xl:grid xl:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] xl:items-start xl:gap-3";
export const ORDER = { stats: "order-0", post: "order-1", week: "order-3", today: "order-4", extra: "order-5" } as const;

// ── icons (inline, 16px) ──────────────────────────────────────────────────
const svg = (d: ReactNode) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden>
    {d}
  </svg>
);
export const Icon = {
  clock: svg(
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>,
  ),
  day: svg(
    <>
      <rect x="3" y="5" width="18" height="16" rx="3" />
      <path d="M3 10h18M8 3v4M16 3v4" />
    </>,
  ),
  stack: svg(
    <>
      <path d="M12 3 3 8l9 5 9-5-9-5Z" />
      <path d="m3 13 9 5 9-5" />
    </>,
  ),
  check: svg(<path d="m5 12 5 5L20 7" />),
  alert: svg(
    <>
      <path d="M12 9v4M12 17h.01" />
      <path d="M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
    </>,
  ),
  film: svg(
    <>
      <rect x="3" y="4" width="18" height="16" rx="3" />
      <path d="M10 9.5v5l4-2.5-4-2.5Z" />
    </>,
  ),
};

// ── pieces ────────────────────────────────────────────────────────────────
/** Title + tabs on the left, small status chips on the right. */
export function TopBar({ nav, children }: { nav: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      {nav}
      {children && <div className="flex flex-wrap items-center gap-2 lg:ml-auto">{children}</div>}
    </div>
  );
}

export function Chip({ children, tone }: { children: ReactNode; tone?: "orange" | "warn" | "danger" }) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1 rounded-full px-2.5 text-[11px] font-medium",
        tone === "orange"
          ? "bg-[var(--accent-soft)] text-[var(--sx-orange)]"
          : tone === "warn"
            ? "bg-[color:var(--warning-bg)] text-[color:var(--warning-fg)]"
            : tone === "danger"
              ? "bg-[color:var(--danger-bg)] text-[color:var(--danger-fg)]"
              : "bg-white/[0.07] text-mute",
      )}
    >
      {children}
    </span>
  );
}

/** Little dashes like the reference: `done` of `total` lit. */
function Dashes({ done, total, hero }: { done: number; total: number; hero?: boolean }) {
  const n = Math.max(1, Math.min(total, 6));
  return (
    <span className="flex gap-1" aria-hidden>
      {Array.from({ length: n }, (_, i) => (
        <span
          key={i}
          className={cn(
            "h-[5px] w-3.5 rounded-full",
            i < done ? (hero ? "bg-white" : "bg-[var(--sx-orange)]") : hero ? "bg-white/35" : "bg-white/15",
          )}
        />
      ))}
    </span>
  );
}

/** One stat card: icon tile, badge, label, big value, progress dashes. */
export function StatCard({
  icon,
  label,
  value,
  badge,
  hero,
  progress,
  className,
}: {
  icon: ReactNode;
  label: string;
  value: ReactNode;
  badge?: ReactNode;
  hero?: boolean;
  progress?: { done: number; total: number };
  className?: string;
}) {
  const body = (
    <>
      <div className="flex items-start justify-between gap-2">
        <span className={cn("grid h-7 w-7 place-items-center rounded-lg", hero ? "bg-white text-[#b83a06]" : "bg-white text-[#141414]")}>{icon}</span>
        {badge && (
          <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-medium", hero ? "bg-black/20 text-white" : "bg-white/[0.07] text-mute")}>
            {badge}
          </span>
        )}
      </div>
      <p className={cn("mt-3 truncate text-[14px]", hero ? "text-white/90" : "text-ink")}>{label}</p>
      <div className="mt-1 flex items-end justify-between gap-2">
        <span className="text-[28px] font-semibold leading-none tracking-tight tabular-nums">{value}</span>
        {progress && <Dashes {...progress} hero={hero} />}
      </div>
    </>
  );
  return hero ? (
    <div className={cn("sx-hero relative overflow-hidden p-1.5", className)}>
      <div className="sx-glass relative rounded-[17px] p-3">{body}</div>
    </div>
  ) : (
    <div className={cn("sx-card p-4 text-ink", className)}>{body}</div>
  );
}

/** A dark card with a title row. */
export function Card({
  title,
  right,
  children,
  className,
}: {
  title?: ReactNode;
  right?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("sx-card min-w-0 p-4", className)}>
      {(title || right) && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          {title && <h2 className="text-[15px] font-medium text-ink">{title}</h2>}
          {right}
        </div>
      )}
      {children}
    </section>
  );
}

// ── week heat-map ─────────────────────────────────────────────────────────
export type CellState = "done" | "ready" | "todo" | "failed";
export type DashPost = { id: string; at: Date; state: CellState; label: string; href: string };

const CELL: Record<CellState, string> = {
  done: "bg-[var(--sx-orange)]",
  ready: "bg-[var(--sx-rose)]",
  todo: "bg-[var(--sx-cream)]",
  failed: "bg-[color:var(--danger-fg)]",
};
const RANK: Record<CellState, number> = { failed: 4, done: 3, ready: 2, todo: 1 };

export const LEGEND: { state: CellState; label: string }[] = [
  { state: "done", label: "Agendado / publicado" },
  { state: "ready", label: "Falta agendar" },
  { state: "todo", label: "Por preparar" },
];

/** "YYYY-MM-DD" in Lisbon. */
export function lisbonDay(d: Date | number): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon" }).format(d);
}
/** Hours since Lisbon midnight (e.g. 19.5). */
export function lisbonHours(d: Date): number {
  const p = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Lisbon", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(d);
  const n = (t: string) => Number(p.find((x) => x.type === t)?.value ?? 0);
  return n("hour") + n("minute") / 60;
}
function addDays(key: string, n: number): string {
  const d = new Date(`${key}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
/** Monday of this week … Sunday of next week (14 days), as Lisbon keys. */
export function twoWeeks(now: number): string[] {
  const today = lisbonDay(now);
  const dow = (new Date(`${today}T12:00:00Z`).getUTCDay() + 6) % 7; // Mon = 0
  const mon = addDays(today, -dow);
  return Array.from({ length: 14 }, (_, i) => addDays(mon, i));
}

/** Rows = the daily posting hours, columns = 14 days; each cell = the post in that slot. */
export function WeekHeat({ hours, posts, now }: { hours: number[]; posts: DashPost[]; now: number }) {
  const days = twoWeeks(now);
  const today = lisbonDay(now);
  const nowH = lisbonHours(new Date(now));
  const cells = new Map<string, DashPost>();
  for (const p of posts) {
    const day = lisbonDay(p.at);
    if (!days.includes(day)) continue;
    const h = lisbonHours(p.at);
    let row = 0;
    hours.forEach((x, i) => {
      if (Math.abs(x - h) < Math.abs(hours[row] - h)) row = i;
    });
    const k = `${day}|${row}`;
    const had = cells.get(k);
    if (!had || RANK[p.state] > RANK[had.state]) cells.set(k, p);
  }
  const wd = ["S", "T", "Q", "Q", "S", "S", "D"];
  return (
    <div className="min-w-0">
      <div className="grid gap-[5px]" style={{ gridTemplateColumns: `2.6rem repeat(${days.length}, minmax(0, 1fr))` }}>
        <span />
        {days.map((d, i) => (
          <span key={d} className={cn("text-center text-[10px] leading-tight", d === today ? "font-semibold text-[var(--sx-orange)]" : "text-faint")}>
            {wd[i % 7]}
            <span className="block">{Number(d.slice(8))}</span>
          </span>
        ))}
        {hours.map((h, r) => (
          <Row key={h} label={`${String(h).padStart(2, "0")}h`}>
            {days.map((d) => {
              const p = cells.get(`${d}|${r}`);
              const past = d < today || (d === today && h < nowH);
              return p ? (
                <Link
                  key={d}
                  href={p.href}
                  scroll={false}
                  title={p.label}
                  className={cn("h-6 rounded-[6px] transition-transform hover:scale-110", CELL[p.state])}
                />
              ) : (
                <span key={d} className={cn("h-6 rounded-[6px]", past ? "bg-white/[0.025]" : "bg-[var(--sx-cell)]")} title={past ? "Passou" : "Livre"} />
              );
            })}
          </Row>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
        {LEGEND.map((l) => (
          <span key={l.state} className="flex items-center gap-1.5 text-[11px] text-mute">
            <span className={cn("h-2.5 w-2.5 rounded-[3px]", CELL[l.state])} />
            {l.label}
          </span>
        ))}
        <span className="flex items-center gap-1.5 text-[11px] text-mute">
          <span className="h-2.5 w-2.5 rounded-[3px] bg-[var(--sx-cell)]" />
          Livre
        </span>
      </div>
    </div>
  );
}
function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <span className="self-center text-[11px] text-mute">{label}</span>
      {children}
    </>
  );
}

// ── today's timeline ──────────────────────────────────────────────────────
/** A line across the day (8h–24h) with the slots, "now", and today's posts as orange pills. */
export function TodayLine({ hours, posts, now }: { hours: number[]; posts: DashPost[]; now: number }) {
  const today = lisbonDay(now);
  const from = Math.max(0, Math.min(8, ...hours) - 1);
  const to = Math.min(24, Math.max(23, ...hours) + 1);
  const x = (h: number) => `${(((h - from) / (to - from)) * 100).toFixed(2)}%`;
  const nowH = lisbonHours(new Date(now));
  const mine = posts.filter((p) => lisbonDay(p.at) === today).sort((a, b) => a.at.getTime() - b.at.getTime());
  return (
    <div className="relative h-[92px] min-w-0">
      {hours.map((h) => (
        <span key={h} className="absolute top-0 -translate-x-1/2 text-[10px] text-faint" style={{ left: x(h) }}>
          {String(h).padStart(2, "0")}:00
          <span className="absolute left-1/2 top-4 h-[66px] w-px bg-white/[0.06]" />
        </span>
      ))}
      <span className="absolute left-0 right-0 top-[46px] h-px bg-white/15" />
      {nowH >= from && nowH <= to && (
        <span className="absolute top-[42px] h-[9px] w-[9px] -translate-x-1/2 rounded-full bg-white ring-4 ring-white/10" style={{ left: x(nowH) }} title="Agora" />
      )}
      {mine.map((p, i) => (
        <Link
          key={p.id}
          href={p.href}
          scroll={false}
          className={cn(
            "absolute flex h-7 -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[11px] font-medium shadow-lg transition-transform hover:scale-105",
            p.state === "done" ? "bg-[var(--sx-orange)] text-white" : p.state === "failed" ? "bg-[color:var(--danger-fg)] text-black" : "bg-[var(--sx-rose)] text-[#3a1a14]",
          )}
          // keep the whole pill inside the card
          style={{ left: `clamp(64px, ${x(lisbonHours(p.at))}, calc(100% - 64px))`, top: i % 2 ? 58 : 30 }}
        >
          {p.label}
        </Link>
      ))}
      {!mine.length && <p className="absolute left-0 right-0 top-[62px] text-center text-[12px] text-faint">Nada para hoje.</p>}
    </div>
  );
}

// ── queue (right column) ──────────────────────────────────────────────────
/** Stacked status bar with percentages above, like the reference's "Onboarding" card. */
export function StatusBar({ parts }: { parts: { label: string; n: number; cls: string }[] }) {
  const total = parts.reduce((a, p) => a + p.n, 0);
  if (!total) return null;
  const shown = parts.filter((p) => p.n > 0);
  return (
    <div>
      <div className="flex gap-1.5">
        {shown.map((p) => (
          <div key={p.label} className="min-w-[44px]" style={{ flex: p.n }}>
            <p className="mb-1 text-[11px] text-mute">{Math.round((p.n / total) * 100)}%</p>
            <div className={cn("h-11 rounded-xl", p.cls)} title={`${p.label}: ${p.n}`} />
          </div>
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
        {shown.map((p) => (
          <span key={p.label} className="flex items-center gap-1.5 text-[11px] text-mute">
            <span className={cn("h-2 w-2 rounded-full", p.cls)} />
            {p.label} · {p.n}
          </span>
        ))}
      </div>
    </div>
  );
}

/** One queue row: time + status, a check circle; tap → it opens right here with its actions. */
export function QueueItem({
  href,
  title,
  sub,
  state,
  fresh,
  selected,
  thumb,
  children,
}: {
  href: string;
  title: string;
  sub: string;
  state: CellState;
  fresh?: boolean;
  selected?: boolean;
  thumb?: string | null;
  children?: ReactNode;
}) {
  return (
    <li className={cn("rounded-2xl transition-colors", selected ? "bg-white/[0.05] ring-1 ring-white/10" : "hover:bg-white/[0.03]")}>
      <Link href={href} scroll={false} aria-expanded={selected} className="flex items-center gap-3 px-2.5 py-2">
        {thumb ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img src={thumb} alt="" loading="lazy" className="h-10 w-8 shrink-0 rounded-lg bg-cloud object-cover" />
        ) : (
          <span className="h-10 w-8 shrink-0 rounded-lg bg-cloud" />
        )}
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            <span className="truncate text-[13px] text-ink">{title}</span>
            {fresh && <span className="rounded-full bg-[var(--sx-orange)] px-1.5 text-[9px] font-semibold uppercase text-white">Novo</span>}
          </span>
          <span className="block truncate text-[11px] text-faint">{sub}</span>
        </span>
        <span
          className={cn(
            "grid h-5 w-5 shrink-0 place-items-center rounded-full",
            state === "done"
              ? "bg-[var(--sx-orange)] text-white"
              : state === "failed"
                ? "bg-[color:var(--danger-fg)] text-black"
                : state === "ready"
                  ? "border border-[var(--sx-rose)]/60"
                  : "border border-white/15",
          )}
        >
          {state === "done" && <span className="scale-75">{Icon.check}</span>}
          {state === "failed" && <span className="text-[11px] font-bold">!</span>}
        </span>
      </Link>
      {selected && children && <div className="px-2.5 pb-3">{children}</div>}
    </li>
  );
}

/** "19:00" + "hoje" / "amanhã" / "sex 12". */
export function slotParts(d: Date, now: number): { time: string; day: string } {
  const time = d.toLocaleTimeString("pt-PT", { timeZone: "Europe/Lisbon", hour: "2-digit", minute: "2-digit" });
  const day = lisbonDay(d);
  if (day === lisbonDay(now)) return { time, day: "hoje" };
  if (day === lisbonDay(now + 86_400_000)) return { time, day: "amanhã" };
  return { time, day: d.toLocaleDateString("pt-PT", { timeZone: "Europe/Lisbon", weekday: "short", day: "numeric" }) };
}

/** Short "sex 11, 08:13". */
export function shortWhen(d: Date): string {
  return d
    .toLocaleString("pt-PT", { timeZone: "Europe/Lisbon", weekday: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })
    .replace(".", "");
}
