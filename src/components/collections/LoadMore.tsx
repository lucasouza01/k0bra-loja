import { Link } from "@/i18n/navigation";

/**
 * "Showing X of Y · Show more". Pages are cumulative (?page=3 shows the first
 * 3 pages), so the next link just asks for one page more and keeps the scroll
 * position — no client JS. Renders the count alone when everything is shown.
 */
export function LoadMore({
  basePath,
  current,
  total,
  label,
  more,
  query,
}: {
  basePath: string;
  current: number;
  total: number;
  /** "Showing 24 of 380" */
  label: string;
  /** "Show more" */
  more: string;
  /** Extra query kept on the link, e.g. "team=france". */
  query?: string;
}) {
  if (total <= 1) return null;
  const href = `${basePath}?${query ? `${query}&` : ""}page=${current + 1}`;
  return (
    <div className="mt-12 flex flex-col items-center gap-4">
      <p className="font-mono text-[12px] uppercase tracking-[0.1em] text-mute" aria-live="polite">
        {label}
      </p>
      {current < total && (
        <Link
          href={href}
          scroll={false}
          className="inline-flex h-12 min-w-56 items-center justify-center border border-line-strong px-8 font-mono text-[12px] uppercase tracking-[0.14em] text-ink transition-colors hover:bg-ink hover:text-on-ink"
        >
          {more}
        </Link>
      )}
    </div>
  );
}
