import type { ReactNode } from "react";
import Link from "next/link";
import { type AdminModule, type ModuleStatus, STATUS_LABEL } from "@/lib/admin-nav";
import { cn } from "@/lib/cn";

export function StatusBadge({ status }: { status: ModuleStatus }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.1em]",
        status === "live" && "bg-[#ecfdf3] text-[#067647]",
        status === "partial" && "bg-[#fff8eb] text-[#b54708]",
        status === "integration" && "bg-cloud text-mute",
      )}
    >
      <span
        className={cn(
          "h-1.5 w-1.5 rounded-full",
          status === "live" && "bg-[#12b76a]",
          status === "partial" && "bg-[#f79009]",
          status === "integration" && "bg-faint",
        )}
      />
      {STATUS_LABEL[status]}
    </span>
  );
}

export function PageHeader({
  module,
  action,
}: {
  module: AdminModule;
  action?: ReactNode;
}) {
  return (
    <div className="mb-7 flex flex-wrap items-start justify-between gap-4">
      <div>
        <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-faint">
          {module.num} · {module.blurb}
        </p>
        <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-ink">{module.title}</h1>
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
}: {
  label: string;
  value: ReactNode;
  sub?: string;
  href?: string;
  /** Optional trend chip, e.g. { text: "+12%", dir: "up" }. */
  delta?: { text: string; dir: "up" | "down" | "flat" };
}) {
  const inner = (
    <>
      <div className="flex items-center justify-between gap-2">
        <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-mute">{label}</p>
        {delta && (
          <span
            className={cn(
              "rounded-full px-2 py-0.5 text-[11px] font-medium",
              delta.dir === "up" && "bg-[#ecfdf3] text-[#067647]",
              delta.dir === "down" && "bg-[#fef3f2] text-[#b42318]",
              delta.dir === "flat" && "bg-cloud text-mute",
            )}
          >
            {delta.text}
          </span>
        )}
      </div>
      <p className="mt-3 text-[28px] font-semibold leading-none tracking-tight text-ink">{value}</p>
      {sub && <p className="mt-2 text-[12px] leading-snug text-faint">{sub}</p>}
    </>
  );
  const cls = "block rounded-xl border border-line bg-card p-5 admin-shadow";
  if (href) {
    return (
      <Link href={href} className={cn(cls, "transition-shadow hover:border-line-strong hover:shadow-md")}>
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
}: {
  title: string;
  children: ReactNode;
  right?: ReactNode;
}) {
  return (
    <section className="rounded-xl border border-line bg-card admin-shadow">
      <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5">
        <h2 className="text-sm font-semibold text-ink">{title}</h2>
        {right}
      </div>
      <div className="p-5">{children}</div>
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
      <div className="mb-7 rounded-xl border border-dashed border-line-strong bg-cloud p-5">
        <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink">Not operational yet</p>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-mute">{note}</p>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        {groups.map((g) => (
          <section key={g.title} className="rounded-xl border border-line bg-card p-5 admin-shadow">
            <h3 className="text-sm font-semibold text-ink">{g.title}</h3>
            <ul className="mt-4 space-y-2">
              {g.items.map((it) => (
                <li key={it} className="flex items-start gap-2 text-sm text-mute">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent)]/40" aria-hidden />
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
