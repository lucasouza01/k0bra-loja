import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Container } from "@/components/ui/Container";
import { ProductDetail } from "@/components/product/ProductDetail";
import { FaqAccordion } from "@/components/product/FaqAccordion";
import { RecommendedForYou } from "@/components/product/RecommendedForYou";
import { Link } from "@/i18n/navigation";
import { PDP_FAQ } from "@/lib/faq";
import { ReviewSection } from "@/components/reviews/ReviewSection";
import { getProductBySlug } from "@/lib/products";
import { getReviewsForProduct } from "@/lib/reviews";
import { productCopy } from "@/data/product-copy";
import { effectivePrice, galleryImages, type Jersey } from "@/data/catalog";
import { SITE_ORIGIN, alternatesFor, localePath, metaDescription } from "@/lib/seo";

/**
 * The product's own description, else the audit copy for its slug (PT on
 * /pt). The seed's placeholder "<title> football shirt." counts as empty.
 */
function describe(jersey: Jersey, locale: string): string {
  const own = jersey.description?.trim() ?? "";
  const placeholder = own === `${jersey.title} football shirt.`;
  return (!placeholder && own) || productCopy(jersey.slug, locale) || own;
}

/** Absolute URL for an image (product photos may be relative proxy links). */
function absolute(url: string): string {
  return /^https?:\/\//.test(url) ? url : `${SITE_ORIGIN}${url.startsWith("/") ? "" : "/"}${url}`;
}

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  const jersey = await getProductBySlug(slug);
  if (!jersey) return {};
  const description = metaDescription(describe(jersey, locale) || jersey.title);
  const image = galleryImages(jersey)[0];
  return {
    title: jersey.title,
    description,
    alternates: alternatesFor(locale, `/product/${jersey.slug}`),
    openGraph: {
      type: "website",
      title: jersey.title,
      description,
      url: localePath(locale, `/product/${jersey.slug}`),
      ...(image ? { images: [{ url: absolute(image) }] } : {}),
    },
  };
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
  const description = describe(jersey, locale);

  // Product structured data — only facts the store states on the page.
  const images = galleryImages(jersey).slice(0, 6).map(absolute);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: jersey.title,
    ...(description ? { description } : {}),
    ...(images.length ? { image: images } : {}),
    ...(jersey.sku ? { sku: jersey.sku } : {}),
    brand: { "@type": "Brand", name: "K0bra" },
    offers: {
      "@type": "Offer",
      url: `${SITE_ORIGIN}${localePath(locale, `/product/${jersey.slug}`)}`,
      priceCurrency: "EUR",
      price: effectivePrice(jersey).toFixed(2),
      availability: jersey.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      itemCondition: "https://schema.org/NewCondition",
    },
  };

  return (
    <>
      <section className="pb-12 pt-4 sm:py-12">
        <Container>
          <script
            type="application/ld+json"
            // JSON.stringify + "<" escaped, so a title can never close the tag.
            dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
          />
          <ProductDetail jersey={{ ...jersey, description }} />
        </Container>
      </section>

      {/* Order (owner, Dec 2026): product → recommendations → short FAQ → reviews → footer. */}
      <RecommendedForYou productId={jersey.id} />

      <section className="py-10">
        <Container>
          <div className="grid gap-6 lg:grid-cols-[1fr_2fr] lg:gap-12">
            <div>
              <h2 className="display text-2xl text-ink sm:text-3xl">{t("title")}</h2>
              <Link href="/faq" className="mt-3 inline-block font-mono text-[11px] uppercase tracking-[0.12em] text-mute underline-offset-4 hover:text-ink hover:underline">
                {t("seeAll")}
              </Link>
            </div>
            <FaqAccordion keys={PDP_FAQ} compact />
          </div>
        </Container>
      </section>

      {reviews.own.length + reviews.others.length > 0 && (
        <section className="border-t border-line py-12">
          <Container>
            <ReviewSection own={reviews.own} reviews={reviews.others} />
          </Container>
        </section>
      )}
    </>
  );
}
