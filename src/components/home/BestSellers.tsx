import { useTranslations } from "next-intl";
import { Container } from "@/components/ui/Container";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { ProductCard } from "@/components/ui/ProductCard";
import { bestSellers } from "@/data/placeholder";

/** Best-sellers grid of product cards. Links resolve to each item's collection. */
export function BestSellers() {
  const t = useTranslations("bestSellers");
  const tbadge = useTranslations("badges");
  const tnav = useTranslations("nav.links");

  return (
    <section className="py-20">
      <Container>
        <SectionHeader
          eyebrow={t("eyebrow")}
          title={t("title")}
          link={{ href: "/drops", label: t("viewAll") }}
        />
        <div className="mt-10 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
          {bestSellers.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              href={`/${product.collection}`}
              badgeLabel={product.badge ? tbadge(product.badge) : undefined}
              ctaLabel={tnav(product.collection)}
            />
          ))}
        </div>
      </Container>
    </section>
  );
}
