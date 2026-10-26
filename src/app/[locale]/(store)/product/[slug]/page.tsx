import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Container } from "@/components/ui/Container";
import { ProductDetail } from "@/components/product/ProductDetail";
import { FaqAccordion } from "@/components/product/FaqAccordion";
import { RecommendedForYou } from "@/components/product/RecommendedForYou";
import { ReviewGallery } from "@/components/reviews/ReviewGallery";
import { getProductBySlug } from "@/lib/products";
import { getReviewsForProduct } from "@/lib/reviews";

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

  const t = await getTranslations({ locale, namespace: "faq" });
  const reviews = await getReviewsForProduct(jersey);

  return (
    <>
      <section className="py-12">
        <Container>
          <ProductDetail jersey={jersey} />
        </Container>
      </section>

      {reviews.length > 0 && (
        <section className="border-t border-line py-12">
          <Container>
            <ReviewGallery reviews={reviews} showPhoto={false} />
          </Container>
        </section>
      )}

      <section className="py-12">
        <Container className="max-w-3xl">
          <h2 className="display mb-2 text-3xl text-ink sm:text-4xl">{t("title")}</h2>
          <FaqAccordion />
        </Container>
      </section>

      {/* AI product recommendations (Claude Opus 4.8) — the single section at the base of the PDP */}
      <RecommendedForYou productId={jersey.id} />
    </>
  );
}
