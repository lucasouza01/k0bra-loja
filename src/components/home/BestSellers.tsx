import { useTranslations } from "next-intl";
import { Container } from "@/components/ui/Container";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { ProductCarousel } from "@/components/ui/ProductCarousel";
import { bestSellers } from "@/data/placeholder";

/** Best-sellers horizontal carousel. Links resolve to each item's collection. */
export function BestSellers() {
  const t = useTranslations("bestSellers");

  return (
    <section className="py-20">
      <Container>
        <SectionHeader
          eyebrow={t("eyebrow")}
          title={t("title")}
          link={{ href: "/drops", label: t("viewAll") }}
        />
        <div className="mt-10">
          <ProductCarousel products={bestSellers} />
        </div>
      </Container>
    </section>
  );
}
