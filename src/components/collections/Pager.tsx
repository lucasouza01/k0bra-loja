import { Link } from "@/i18n/navigation";

/** Page navigation: ← [Page x of y] →. Renders nothing for a single page. */
export function Pager({
  basePath,
  current,
  total,
  label,
}: {
  basePath: string;
  current: number;
  total: number;
  label: string;
}) {
  if (total <= 1) return null;
  const btn =
    "inline-flex h-10 w-12 items-center justify-center border border-line-strong font-mono text-sm text-ink transition-colors hover:bg-ink hover:text-on-ink";
  const off = "inline-flex h-10 w-12 items-center justify-center border border-line font-mono text-sm text-faint opacity-40";
  return (
    <div className="mt-12 flex items-center justify-center gap-4">
      {current > 1 ? (
        <Link href={`${basePath}?page=${current - 1}`} className={btn} aria-label="Previous page">
          ←
        </Link>
      ) : (
        <span className={off} aria-hidden>
          ←
        </span>
      )}
      <span className="font-mono text-[12px] uppercase tracking-[0.1em] text-mute">{label}</span>
      {current < total ? (
        <Link href={`${basePath}?page=${current + 1}`} className={btn} aria-label="Next page">
          →
        </Link>
      ) : (
        <span className={off} aria-hidden>
          →
        </span>
      )}
    </div>
  );
}
