import { getTranslations, setRequestLocale } from "next-intl/server";
import { Container } from "@/components/ui/Container";
import { FaqAccordion } from "@/components/product/FaqAccordion";
import { routing } from "@/i18n/routing";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "faq" });
  return { title: t("title") };
}

export default async function FaqPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "faq" });

  return (
    <section className="py-16">
      <Container className="max-w-3xl">
        <p className="eyebrow mb-3 text-mute">{t("eyebrow")}</p>
        <h1 className="display mb-8 text-4xl text-ink sm:text-5xl">{t("title")}</h1>
        <FaqAccordion />
      </Container>
    </section>
  );
}
