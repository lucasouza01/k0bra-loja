import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Container } from "@/components/ui/Container";
import { ProductDetail } from "@/components/product/ProductDetail";
import { FaqAccordion } from "@/components/product/FaqAccordion";
import { RelatedJerseys } from "@/components/product/RelatedJerseys";
import { getJersey, jerseys } from "@/data/catalog";
import { routing } from "@/i18n/routing";

export function generateStaticParams() {
  return routing.locales.flatMap((locale) =>
    jerseys.map((j) => ({ locale, slug: j.slug })),
  );
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { slug } = await params;
  const jersey = getJersey(slug);
  return jersey ? { title: jersey.title } : {};
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  setRequestLocale(locale);

  const jersey = getJersey(slug);
  if (!jersey) notFound();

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

      <RelatedJerseys jersey={jersey} />
    </>
  );
}
