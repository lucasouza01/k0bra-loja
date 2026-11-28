import { Link } from "@/i18n/navigation";
import { ProductImage } from "@/components/ui/ProductImage";
import { cn } from "@/lib/cn";
import type { TeamChip } from "@/lib/ranking";

/**
 * Horizontal row of round team "chips" at the top of a listing (most famous
 * first): the store's own photo of that team's best kit in a circle + the team
 * name. Tapping one filters the listing to that team; "All" clears it. No
 * crests or third-party logos — only the store's own product photos.
 */
export function TeamRail({
  basePath,
  teams,
  active,
  allLabel,
  ariaLabel,
  linkTo = "filter",
}: {
  basePath: string;
  teams: TeamChip[];
  active: string | null;
  /** Label of the leading "All" chip; omit to hide it. */
  allLabel?: string;
  ariaLabel: string;
  /** "filter": chips add ?team= to basePath; "page": chips open /collection/<slug>. */
  linkTo?: "filter" | "page";
}) {
  if (teams.length < 2) return null;
  const hrefFor = (slug: string) =>
    linkTo === "page" ? `/collection/${slug}` : `${basePath}?team=${encodeURIComponent(slug)}`;
  const circle =
    "flex h-16 w-16 items-center justify-center overflow-hidden rounded-full border bg-card transition-colors sm:h-[72px] sm:w-[72px]";
  const label = "mt-2 line-clamp-2 w-[76px] text-center text-[11px] leading-tight sm:w-[84px] sm:text-[12px]";

  return (
    <nav aria-label={ariaLabel} className="-mx-4 mt-8 sm:-mx-6">
      <ul className="no-scrollbar flex gap-3 overflow-x-auto px-4 pb-2 sm:gap-4 sm:px-6">
        {allLabel && (
        <li className="shrink-0">
          <Link
            href={basePath}
            aria-current={active === null ? "page" : undefined}
            className="group flex flex-col items-center"
          >
            <span
              className={cn(
                circle,
                "font-mono text-[11px] uppercase tracking-[0.1em]",
                active === null ? "border-ink bg-ink text-on-ink" : "border-line text-ink group-hover:border-ink",
              )}
            >
              {allLabel}
            </span>
            <span className={cn(label, active === null ? "font-semibold text-ink" : "text-mute")}>{allLabel}</span>
          </Link>
        </li>
        )}
        {teams.map((t) => {
          const on = active === t.slug;
          return (
            <li key={t.slug} className="shrink-0">
              <Link
                href={hrefFor(t.slug)}
                aria-current={on ? "page" : undefined}
                className="group flex flex-col items-center"
              >
                <span className={cn(circle, on ? "border-2 border-ink" : "border-line group-hover:border-ink")}>
                  <ProductImage
                    imageUrl={t.sample.imageUrl}
                    colorway={t.sample.colorway}
                    title=""
                    seed={t.sample.slug}
                    className="h-full w-full p-2"
                    imgClassName="object-contain p-1.5"
                  />
                </span>
                <span className={cn(label, on ? "font-semibold text-ink" : "text-mute group-hover:text-ink")}>
                  {t.name}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
