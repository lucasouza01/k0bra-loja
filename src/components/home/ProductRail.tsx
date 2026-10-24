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
}: {
  eyebrow: string;
  title: string;
  items: Jersey[];
  viewAllHref?: string;
  viewAllLabel?: string;
  tone?: "paper" | "cloud";
}) {
  if (items.length === 0) return null;
  return (
    <section className={cn("py-20", tone === "cloud" ? "border-y border-line bg-cloud" : "bg-paper")}>
      <Container>
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line-strong/20 pb-5">
          <div>
            <p className="eyebrow mb-3 text-mute">{eyebrow}</p>
            <h2 className="display text-3xl text-ink sm:text-4xl">{title}</h2>
          </div>
          {viewAllHref && viewAllLabel && (
            <Link
              href={viewAllHref}
              className="group inline-flex items-center gap-2 font-mono text-xs uppercase tracking-[0.14em] text-ink transition-colors hover:text-mute"
            >
              {viewAllLabel}
              <ArrowRightIcon width={16} height={16} className="transition-transform group-hover:translate-x-1" />
            </Link>
          )}
        </div>

        <div className="mt-10 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 lg:grid-cols-4">
          {items.map((jersey) => (
            <JerseyCard key={jersey.id} jersey={jersey} />
          ))}
        </div>
      </Container>
    </section>
  );
}
