import { useTranslations } from "next-intl";
import { Container } from "@/components/ui/Container";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { JerseyCard } from "@/components/ui/JerseyCard";
import { jerseys } from "@/data/catalog";

const FEATURED = jerseys.filter((j) => j.category !== "training").slice(0, 8);

/** Featured Jerseys — responsive product grid. */
export function FeaturedJerseys() {
  const t = useTranslations("featured");

  return (
    <section className="py-20">
      <Container>
        <SectionHeader
          eyebrow={t("eyebrow")}
          title={t("title")}
          link={{ href: "/jerseys", label: t("viewAll") }}
        />
        <div className="mt-10 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 lg:grid-cols-4">
          {FEATURED.map((jersey) => (
            <JerseyCard key={jersey.id} jersey={jersey} />
          ))}
        </div>
      </Container>
    </section>
  );
}
