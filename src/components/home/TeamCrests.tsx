import { Link } from "@/i18n/navigation";
import { Container } from "@/components/ui/Container";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { ProductImage } from "@/components/ui/ProductImage";
import type { TeamCard } from "@/lib/home";

/**
 * "Featured clubs" — the most iconic clubs in the catalogue, shown with their
 * real product photo. A horizontal snap carousel on mobile, a grid on desktop.
 */
export function TeamCrests({
  eyebrow,
  title,
  clubs,
  unit,
}: {
  eyebrow: string;
  title: string;
  clubs: TeamCard[];
  unit: string;
}) {
  if (clubs.length === 0) return null;
  return (
    <section className="border-y border-line bg-cloud py-20">
      <Container>
        <SectionHeader eyebrow={eyebrow} title={title} className="border-line-strong/20" />
        <ul className="no-scrollbar mt-10 flex snap-x gap-4 overflow-x-auto pb-2 lg:grid lg:grid-cols-4 lg:gap-6 lg:overflow-visible lg:pb-0">
          {clubs.map((c) => (
            <li key={c.slug} className="w-[66%] shrink-0 snap-start sm:w-[42%] md:w-[30%] lg:w-auto">
              <Link href={`/collection/${c.slug}`} className="group flex flex-col focus-visible:outline-none">
                <div className="aspect-square overflow-hidden border border-line bg-card">
                  <ProductImage
                    imageUrl={c.sample.imageUrl}
                    colorway={c.sample.colorway}
                    title={c.name}
                    seed={c.slug}
                    className="h-full w-full p-6 transition-transform duration-500 ease-out group-hover:scale-105"
                    imgClassName="transition-transform duration-500 ease-out group-hover:scale-105"
                  />
                </div>
                <span className="mt-3 text-sm font-semibold leading-tight text-ink">{c.name}</span>
                <span className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-faint">
                  {c.count} {unit}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}
