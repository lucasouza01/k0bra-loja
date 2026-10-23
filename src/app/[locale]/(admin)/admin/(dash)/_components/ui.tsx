import type { ReactNode } from "react";
import { type AdminModule, type ModuleStatus, STATUS_LABEL } from "@/lib/admin-nav";
import { cn } from "@/lib/cn";

export function StatusBadge({ status }: { status: ModuleStatus }) {
  return (
    <span
      className={cn(
        "inline-block whitespace-nowrap px-2 py-1 font-mono text-[10px] uppercase tracking-[0.12em]",
        status === "live" && "bg-ink text-on-ink",
        status === "partial" && "border border-line-strong text-ink",
        status === "integration" && "border border-dashed border-line-strong text-mute",
      )}
    >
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
    <div className="mb-8 border-b border-line pb-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-faint">
            {module.num} — {module.blurb}
          </p>
          <h1 className="display mt-2 text-3xl text-ink">{module.title}</h1>
        </div>
        <div className="flex items-center gap-3">
          <StatusBadge status={module.status} />
          {action}
        </div>
      </div>
    </div>
  );
}

export function StatTile({
  label,
  value,
  sub,
  href,
}: {
  label: string;
  value: ReactNode;
  sub?: string;
  href?: string;
}) {
  const inner = (
    <>
      <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-mute">{label}</p>
      <p className="display mt-3 text-3xl text-ink">{value}</p>
      {sub && <p className="mt-2 text-[12px] text-faint">{sub}</p>}
    </>
  );
  const cls = "block border border-line bg-card p-5";
  if (href) {
    return (
      <a href={href} className={cn(cls, "transition-colors hover:border-line-strong")}>
        {inner}
      </a>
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
    <section className="border border-line bg-card">
      <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3">
        <h2 className="font-mono text-[12px] uppercase tracking-[0.14em] text-ink">{title}</h2>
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
      <div className="mb-8 border border-dashed border-line-strong bg-cloud p-5">
        <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink">Not operational yet</p>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-mute">{note}</p>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        {groups.map((g) => (
          <section key={g.title} className="border border-line bg-card p-5">
            <h3 className="font-mono text-[12px] uppercase tracking-[0.14em] text-ink">{g.title}</h3>
            <ul className="mt-4 space-y-2">
              {g.items.map((it) => (
                <li key={it} className="flex items-start gap-2 text-sm text-mute">
                  <span className="mt-1.5 h-1 w-1 shrink-0 bg-faint" aria-hidden />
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
