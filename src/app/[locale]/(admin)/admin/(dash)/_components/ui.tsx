import type { ReactNode } from "react";
import Link from "next/link";
import { type AdminModule, type ModuleStatus, STATUS_LABEL } from "@/lib/admin-nav";
import { cn } from "@/lib/cn";

/** One semantic colour per state, used everywhere a status reads as a chip. */
const STATE_CLS: Record<"success" | "warning" | "danger" | "neutral", string> = {
  success: "bg-[color:var(--success-bg)] text-[color:var(--success-fg)]",
  warning: "bg-[color:var(--warning-bg)] text-[color:var(--warning-fg)]",
  danger: "bg-[color:var(--danger-bg)] text-[color:var(--danger-fg)]",
  neutral: "bg-cloud-2 text-mute",
};
const STATE_DOT: Record<"success" | "warning" | "danger" | "neutral", string> = {
  success: "bg-[color:var(--success-fg)]",
  warning: "bg-[color:var(--warning-fg)]",
  danger: "bg-[color:var(--danger-fg)]",
  neutral: "bg-[color:var(--neutral-fg)]",
};

/** Reusable status/semantic chip — the one pill style every module shares. */
export function Chip({
  tone,
  children,
  dot = true,
}: {
  tone: "success" | "warning" | "danger" | "neutral";
  children: ReactNode;
  dot?: boolean;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.1em]",
        STATE_CLS[tone],
      )}
    >
      {dot && <span className={cn("h-1.5 w-1.5 rounded-full", STATE_DOT[tone])} aria-hidden />}
      {children}
    </span>
  );
}

const MODULE_TONE: Record<ModuleStatus, "success" | "warning" | "neutral"> = {
  live: "success",
  partial: "warning",
  integration: "neutral",
};

export function StatusBadge({ status }: { status: ModuleStatus }) {
  return <Chip tone={MODULE_TONE[status]}>{STATUS_LABEL[status]}</Chip>;
}

export function PageHeader({
  module,
  action,
}: {
  module: AdminModule;
  action?: ReactNode;
}) {
  return (
    <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
      <div>
        <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-faint">
          {module.num} · {module.blurb}
        </p>
        <h1 className="mt-1.5 text-[26px] font-semibold tracking-tight text-ink">{module.title}</h1>
      </div>
      <div className="flex items-center gap-3">
        <StatusBadge status={module.status} />
        {action}
      </div>
    </div>
  );
}

export function StatTile({
  label,
  value,
  sub,
  href,
  delta,
  icon,
}: {
  label: string;
  value: ReactNode;
  sub?: string;
  href?: string;
  /** Optional trend chip, e.g. { text: "+12%", dir: "up" }. */
  delta?: { text: string; dir: "up" | "down" | "flat" };
  /** Optional small glyph shown beside the label (keeps the number the focus). */
  icon?: ReactNode;
}) {
  const deltaTone = delta?.dir === "up" ? "success" : delta?.dir === "down" ? "danger" : "neutral";
  const inner = (
    <>
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-faint">
          {icon}
          {label}
        </span>
        {delta && <Chip tone={deltaTone} dot={false}>{delta.text}</Chip>}
      </div>
      <p className="mt-3.5 text-[30px] font-semibold leading-none tracking-tight text-ink tabular-nums">{value}</p>
      {sub && <p className="mt-2.5 text-[12px] leading-snug text-faint">{sub}</p>}
    </>
  );
  const cls = "block rounded-2xl border border-line bg-card p-5 admin-shadow";
  if (href) {
    return (
      <Link href={href} className={cn(cls, "transition-colors hover:border-line-strong hover:bg-cloud")}>
        {inner}
      </Link>
    );
  }
  return <div className={cls}>{inner}</div>;
}

export function Panel({
  title,
  children,
  right,
  compact,
}: {
  title: string;
  children: ReactNode;
  right?: ReactNode;
  /** Tighter padding (short windows). */
  compact?: boolean;
}) {
  return (
    <section className="rounded-2xl border border-line bg-card admin-shadow">
      <div className={`flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-line ${compact ? "px-4 py-2.5" : "px-5 py-4"}`}>
        <h2 className="text-sm font-semibold text-ink">{title}</h2>
        {right}
      </div>
      <div className={compact ? "p-4" : "p-5"}>{children}</div>
    </section>
  );
}

/**
 * Honest scaffold for a module that is planned or needs an external integration.
 * It lists the capabilities the module will offer and states plainly that they
 * are not operational yet — so nothing fake (payments, tracking, confirmations)
 * is ever implied.
 */
export function ModuleScaffold({
  module,
  note,
  groups,
}: {
  module: AdminModule;
  note: string;
  groups: { title: string; items: string[] }[];
}) {
  return (
    <>
      <PageHeader module={module} />
      <div className="mb-7 rounded-2xl border border-dashed border-line-strong bg-cloud p-5">
        <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink">Not operational yet</p>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-mute">{note}</p>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        {groups.map((g) => (
          <section key={g.title} className="rounded-2xl border border-line bg-card p-5 admin-shadow">
            <h3 className="text-sm font-semibold text-ink">{g.title}</h3>
            <ul className="mt-4 space-y-2">
              {g.items.map((it) => (
                <li key={it} className="flex items-start gap-2 text-sm text-mute">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent)]/50" aria-hidden />
                  <span>{it}</span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}

/**
 * Admin → Redes sociais: two columns on wide screens, each as tall as the
 * window and scrolling on its own — so the paste box and the queue are both in
 * view even in a half-height window (owner, Dec 2026).
 */
const FIT = "lg:max-h-[calc(100dvh-8.75rem)] lg:overflow-y-auto lg:overscroll-contain lg:pb-1 lg:pr-1";
export const SOCIAL_GRID = "flex flex-col gap-4 lg:grid lg:grid-cols-2 lg:items-start";
/** Left: the "new post" box + the folded extras (on phones its parts flow into the page, queue right after the box). */
export const SOCIAL_COL_LEFT = `contents lg:flex lg:min-w-0 lg:flex-col lg:gap-4 ${FIT}`;
/** Right: the queue. */
export const SOCIAL_COL = `order-1 flex min-w-0 flex-col gap-4 lg:order-none ${FIT}`;
/** The folded extras in the left column (settings…): after the queue on phones. */
export const SOCIAL_EXTRA = "order-2 flex min-w-0 flex-col gap-4";
