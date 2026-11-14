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
}: {
  eyebrow: string;
  title: string;
  items: Jersey[];
  viewAllHref?: string;
  viewAllLabel?: string;
  tone?: "paper" | "cloud";
  carousel?: boolean;
}) {
  if (items.length === 0) return null;
  return (
    <section className={cn("py-20", tone === "cloud" ? "border-y border-line bg-cloud" : "bg-paper")}>
      <Container>
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
          <div>
            <p className="eyebrow mb-2 text-mute">{eyebrow}</p>
            <h2 className="text-3xl tracking-tight text-ink sm:text-4xl [font-family:var(--font-fancy),serif]">{title}</h2>
          </div>
          {viewAllHref && viewAllLabel && (
            <Link
              href={viewAllHref}
              className="group inline-flex h-10 items-center gap-2 rounded-full bg-ink px-5 font-mono text-[11px] uppercase tracking-[0.14em] text-on-ink transition-colors hover:bg-ink-2"
            >
              {viewAllLabel}
              <ArrowRightIcon width={14} height={14} className="transition-transform group-hover:translate-x-0.5" />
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
      </Container>
    </section>
  );
}
