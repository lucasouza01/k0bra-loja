import { Link } from "@/i18n/navigation";
import { Container } from "@/components/ui/Container";
import { ProductImage } from "@/components/ui/ProductImage";
import { ArrowRightIcon } from "@/components/ui/Icons";
import type { NationCard } from "@/lib/home";

/** Grid of national-team collections with a cover image and a "view all" link. */
export function NationsRail({
  eyebrow,
  title,
  nations,
  unit,
  viewAllHref,
  viewAllLabel,
}: {
  eyebrow: string;
  title: string;
  nations: NationCard[];
  unit: string;
  viewAllHref: string;
  viewAllLabel: string;
}) {
  if (nations.length === 0) return null;
  return (
    <section className="bg-paper py-20">
      <Container>
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line-strong/20 pb-5">
          <div>
            <p className="eyebrow mb-3 text-mute">{eyebrow}</p>
            <h2 className="display text-3xl text-ink sm:text-4xl">{title}</h2>
          </div>
        </div>

        <ul className="mt-10 grid grid-cols-2 gap-x-4 gap-y-10 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-8">
          {nations.map((n) => (
            <li key={n.slug}>
              <Link href={`/collection/${n.slug}`} className="group flex flex-col focus-visible:outline-none">
                <div className="aspect-square overflow-hidden border border-line bg-cloud">
                  <ProductImage
                    imageUrl={n.sample.imageUrl}
                    colorway={n.sample.colorway}
                    title={n.name}
                    seed={n.slug}
                    className="h-full w-full p-4 transition-transform duration-500 ease-out group-hover:scale-105"
                    imgClassName="transition-transform duration-500 ease-out group-hover:scale-105"
                  />
                </div>
                <span className="mt-3 text-xs font-semibold leading-tight text-ink">{n.name}</span>
                <span className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-faint">
                  {n.count} {unit}
                </span>
              </Link>
            </li>
          ))}
        </ul>

        <div className="mt-10">
          <Link
            href={viewAllHref}
            className="group inline-flex h-12 items-center gap-2 border border-line-strong px-6 font-mono text-xs uppercase tracking-[0.16em] text-ink transition-colors hover:bg-ink hover:text-on-ink"
          >
            {viewAllLabel}
            <ArrowRightIcon width={16} height={16} className="transition-transform group-hover:translate-x-1" />
          </Link>
        </div>
      </Container>
    </section>
  );
}
