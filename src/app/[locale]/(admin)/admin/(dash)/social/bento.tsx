import type { ReactNode } from "react";
import Link from "next/link";
import { cn } from "@/lib/cn";

/**
 * Admin → Redes sociais "bento" dashboard (owner's reference, Dec 2026): one
 * top bar (title + tabs + key numbers), then tiles that all fit in the window.
 * On wide screens the grid is exactly the window's height and each column
 * scrolls on its own; on phones the tiles stack.
 */

/** Grid height = window − admin top bar − this page's top bar. */
export const BENTO_H = "lg:h-[calc(100dvh-9.25rem)]";

/** 3 columns: new post · selected post · queue. */
export const BENTO_GRID = cn(
  "flex flex-col gap-3 lg:grid lg:grid-cols-[minmax(290px,0.95fr)_minmax(0,1.35fr)_minmax(250px,0.85fr)]",
  BENTO_H,
);
const COL_FIT = "lg:min-h-0 lg:overflow-y-auto lg:overscroll-contain";
/** Left column: its tiles flow into the page on phones (queue right after the new-post tile). */
export const BENTO_LEFT = cn("contents lg:flex lg:flex-col lg:gap-3", COL_FIT);
export const BENTO_CENTER = cn("order-1 flex min-w-0 flex-col gap-3 lg:order-none", COL_FIT);
export const BENTO_RIGHT = cn("order-2 flex min-w-0 flex-col gap-3 lg:order-none", COL_FIT);
/** Folded extras (settings…) in the left column: last on phones. */
export const BENTO_EXTRA = "order-3 flex min-w-0 flex-col gap-3 lg:order-none";

/** Title + tabs on the left, the tab's key numbers on the right. */
export function TopBar({ nav, children }: { nav: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
      {nav}
      {children && <div className="flex flex-wrap items-center gap-y-2 lg:ml-auto">{children}</div>}
    </div>
  );
}

/** One key number, like "Na fila 6" — label in two short mono lines, big value. */
export function Kpi({ label, value, sub, tone }: { label: string; value: ReactNode; sub?: string; tone?: "warn" | "ok" }) {
  return (
    <div className="flex items-center gap-2 border-l border-line px-3 first:border-l-0 first:pl-0 lg:first:border-l lg:first:pl-3">
      <span className="max-w-[72px] font-mono text-[9.5px] uppercase leading-tight tracking-[0.1em] text-faint">
        {label}
        {sub && <span className="block normal-case tracking-normal text-mute">{sub}</span>}
      </span>
      <span
        className={cn(
          "text-[22px] font-semibold leading-none tabular-nums tracking-tight",
          tone === "warn" ? "text-[color:var(--warning-fg)]" : tone === "ok" ? "text-[color:var(--success-fg)]" : "text-ink",
        )}
      >
        {value}
      </span>
    </div>
  );
}

/** A rounded tile with a small title row. */
export function Tile({
  title,
  right,
  children,
  className,
  bodyClass,
}: {
  title?: ReactNode;
  right?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClass?: string;
}) {
  return (
    <section className={cn("flex min-w-0 flex-col rounded-3xl border border-line bg-card admin-shadow", className)}>
      {(title || right) && (
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 pt-3.5 pb-2">
          {title && <h2 className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink">{title}</h2>}
          {right}
        </div>
      )}
      <div className={cn("min-w-0 px-4 pb-4", !(title || right) && "pt-4", bodyClass)}>{children}</div>
    </section>
  );
}

/** One post in the queue list: tap → it shows big in the middle tile. */
export function QueueCard({
  href,
  thumb,
  when,
  label,
  cls,
  fresh,
  selected,
  sub,
}: {
  href: string;
  thumb?: string | null;
  when: string;
  label: string;
  cls: string;
  fresh?: boolean;
  selected?: boolean;
  sub?: string;
}) {
  return (
    <li>
      <Link
        href={href}
        scroll={false}
        aria-current={selected ? "true" : undefined}
        className={cn(
          "flex items-center gap-3 rounded-2xl border p-2 transition-colors",
          selected ? "border-[var(--accent)] bg-cloud" : "border-transparent hover:bg-cloud",
        )}
      >
        {thumb ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img src={thumb} alt="" loading="lazy" className="h-14 w-10 shrink-0 rounded-lg bg-cloud object-cover" />
        ) : (
          <span className="h-14 w-10 shrink-0 rounded-lg bg-cloud" />
        )}
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            <span className="truncate font-mono text-[12px] font-semibold text-ink">{when}</span>
            {fresh && <span className="rounded-full bg-ink px-1.5 font-mono text-[9px] uppercase tracking-[0.08em] text-on-ink">Novo</span>}
          </span>
          <span className={cn("mt-1 inline-block max-w-full truncate rounded-full px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.08em]", cls)}>
            {label}
          </span>
          {sub && <span className="mt-0.5 block truncate text-[11px] text-faint">{sub}</span>}
        </span>
      </Link>
    </li>
  );
}

/** "YYYY-MM-DD" of a date in Lisbon. */
export function lisbonDay(d: Date | number): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon" }).format(d);
}

/** "19:00" + "hoje" / "amanhã" / "sex 12" for a KPI. */
export function slotParts(d: Date, now: number): { time: string; day: string } {
  const time = d.toLocaleTimeString("pt-PT", { timeZone: "Europe/Lisbon", hour: "2-digit", minute: "2-digit" });
  const day = lisbonDay(d);
  if (day === lisbonDay(now)) return { time, day: "hoje" };
  if (day === lisbonDay(now + 86_400_000)) return { time, day: "amanhã" };
  return { time, day: d.toLocaleDateString("pt-PT", { timeZone: "Europe/Lisbon", weekday: "short", day: "numeric" }) };
}
