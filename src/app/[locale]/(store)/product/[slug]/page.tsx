import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Container } from "@/components/ui/Container";
import { ProductDetail } from "@/components/product/ProductDetail";
import { FaqAccordion } from "@/components/product/FaqAccordion";
import { RelatedJerseys } from "@/components/product/RelatedJerseys";
import { RecommendedForYou } from "@/components/product/RecommendedForYou";
import { getProductBySlug, getRelatedProducts } from "@/lib/products";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { slug } = await params;
  const jersey = await getProductBySlug(slug);
  return jersey ? { title: jersey.title } : {};
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  setRequestLocale(locale);

  const jersey = await getProductBySlug(slug);
  if (!jersey) notFound();

  const related = await getRelatedProducts(jersey, 4);
  const t = await getTranslations({ locale, namespace: "faq" });

  return (
    <>
      <section className="py-12">
        <Container>
          <ProductDetail jersey={jersey} />
        </Container>
      </section>

      <section className="py-12">
        <Container className="max-w-3xl">
          <h2 className="display mb-2 text-3xl text-ink sm:text-4xl">{t("title")}</h2>
          <FaqAccordion />
        </Container>
      </section>

      <RelatedJerseys items={related} />

      {/* AI product recommendations (Claude Opus 4.8) at the base of the PDP */}
      <RecommendedForYou productId={jersey.id} />
    </>
  );
}
