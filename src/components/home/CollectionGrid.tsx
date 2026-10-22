import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Container } from "@/components/ui/Container";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { ArrowRightIcon } from "@/components/ui/Icons";
import { collections } from "@/data/placeholder";

function tileGradient(id: string): string {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 37 + id.charCodeAt(i)) % 360;
  return `linear-gradient(135deg, hsl(${hash} 28% 10%), hsl(${(hash + 55) % 360} 32% 5%))`;
}

/** Grid of the six collections, each linking to its collection page. */
export function CollectionGrid() {
  const t = useTranslations("collections");
  const tnav = useTranslations("nav.links");

  return (
    <section className="py-20">
      <Container>
        <SectionHeader eyebrow={t("eyebrow")} title={t("title")} />
        <ul className="mt-10 grid grid-cols-1 gap-px bg-line sm:grid-cols-2 lg:grid-cols-3">
          {collections.map((collection) => (
            <li key={collection.id}>
              <Link
                href={`/${collection.slug}`}
                className="group relative flex aspect-[4/3] flex-col justify-end overflow-hidden bg-ink p-6 transition-colors"
                style={{ backgroundImage: tileGradient(collection.id) }}
              >
                <span
                  aria-hidden="true"
                  className="display pointer-events-none absolute -right-2 -top-6 select-none text-[7rem] leading-none text-bone/[0.04] transition-colors group-hover:text-accent/[0.08]"
                >
                  {tnav(collection.id).slice(0, 2)}
                </span>
                <h3 className="display text-3xl text-bone transition-colors group-hover:text-accent">
                  {tnav(collection.id)}
                </h3>
                <p className="mt-1 flex items-center gap-2 font-mono text-xs uppercase tracking-[0.12em] text-bone-dim">
                  {t(`items.${collection.id}`)}
                  <ArrowRightIcon
                    width={14}
                    height={14}
                    className="transition-transform group-hover:translate-x-1"
                  />
                </p>
              </Link>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}
