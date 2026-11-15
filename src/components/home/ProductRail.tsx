import { Link } from "@/i18n/navigation";
import { Container } from "@/components/ui/Container";
import { JerseyCard } from "@/components/ui/JerseyCard";
import { ArrowRightIcon } from "@/components/ui/Icons";
import { cn } from "@/lib/cn";
import type { Jersey } from "@/data/catalog";

/**
 * A titled homepage section: eyebrow + title, a grid of jerseys, and an optional
 * "view all" link. Renders nothing when there are no items, so empty sections
 * never show an empty shell.
 */
export function ProductRail({
  eyebrow,
  title,
  items,
  viewAllHref,
  viewAllLabel,
  tone = "paper",
  carousel = false,
  tightTop = false,
}: {
  eyebrow: string;
  title: string;
  items: Jersey[];
  viewAllHref?: string;
  viewAllLabel?: string;
  tone?: "paper" | "cloud";
  carousel?: boolean;
  tightTop?: boolean;
}) {
  if (items.length === 0) return null;
  return (
    <section
      className={cn(
        "pb-20",
        tightTop ? "pt-8" : "pt-20",
        tone === "cloud" ? "border-y border-line bg-cloud" : "bg-paper",
      )}
    >
      <Container>
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line-strong/20 pb-5">
          <div>
            <p className="eyebrow mb-3 text-mute">{eyebrow}</p>
            <h2 className="display text-3xl text-ink sm:text-4xl">{title}</h2>
          </div>
          {viewAllHref && viewAllLabel && (
            <Link
              href={viewAllHref}
              className="group hidden items-center gap-2 font-mono text-xs uppercase tracking-[0.14em] text-ink transition-colors hover:text-mute sm:inline-flex"
            >
              {viewAllLabel}
              <ArrowRightIcon width={16} height={16} className="transition-transform group-hover:translate-x-1" />
            </Link>
          )}
        </div>

        {carousel ? (
          <ul className="no-scrollbar mt-10 flex snap-x gap-4 overflow-x-auto pb-2 lg:grid lg:grid-cols-4 lg:gap-x-4 lg:gap-y-10 lg:overflow-visible lg:pb-0">
            {items.map((jersey) => (
              <li key={jersey.id} className="w-[66%] shrink-0 snap-start sm:w-[42%] md:w-[30%] lg:w-auto">
                <JerseyCard jersey={jersey} />
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-10 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 lg:grid-cols-4">
            {items.map((jersey) => (
              <JerseyCard key={jersey.id} jersey={jersey} />
            ))}
          </div>
        )}

        {/* Mobile: the "view all" link sits below the rail instead of the header. */}
        {viewAllHref && viewAllLabel && (
          <Link
            href={viewAllHref}
            className="mt-8 flex items-center justify-center gap-2 border border-line-strong py-3.5 font-mono text-xs uppercase tracking-[0.14em] text-ink transition-colors hover:bg-ink hover:text-on-ink sm:hidden"
          >
            {viewAllLabel}
            <ArrowRightIcon width={16} height={16} />
          </Link>
        )}
      </Container>
    </section>
  );
}
