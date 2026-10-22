import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Container } from "@/components/ui/Container";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { JerseyGraphic } from "@/components/ui/JerseyGraphic";
import { ArrowRightIcon } from "@/components/ui/Icons";
import { CATEGORIES } from "@/data/catalog";

/** Shop by Category — visual cards for the four jersey categories. */
export function CategoryGrid() {
  const t = useTranslations("categories");

  return (
    <section className="py-20">
      <Container>
        <SectionHeader eyebrow={t("eyebrow")} title={t("title")} />
        <ul className="mt-10 grid grid-cols-2 gap-4 lg:grid-cols-4">
          {CATEGORIES.map((cat) => (
            <li key={cat.id}>
              <Link href={`/${cat.slug}`} className="group block">
                <div className="flex aspect-[4/5] items-center justify-center overflow-hidden border border-line bg-cloud">
                  <JerseyGraphic
                    colorway={cat.colorway}
                    seed={`cat-${cat.id}`}
                    className="h-[82%] w-[82%] transition-transform duration-500 ease-out group-hover:scale-105"
                  />
                </div>
                <div className="flex items-center justify-between gap-2 pt-4">
                  <h3 className="display text-xl text-ink">{t(`items.${cat.id}`)}</h3>
                  <ArrowRightIcon
                    width={18}
                    height={18}
                    className="text-ink transition-transform group-hover:translate-x-1"
                  />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}
