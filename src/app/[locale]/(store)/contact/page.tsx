import { getTranslations, setRequestLocale } from "next-intl/server";
import { Container } from "@/components/ui/Container";
import { ContactForm } from "@/components/contact/ContactForm";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "contact" });
  return { title: t("title") };
}

export default async function ContactPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "contact" });
  return (
    <section className="py-16">
      <Container className="max-w-xl">
        <p className="eyebrow mb-4 text-mute">{t("eyebrow")}</p>
        <h1 className="display text-4xl text-ink sm:text-5xl">{t("title")}</h1>
        <p className="mt-5 text-base leading-relaxed text-mute">
          {t("intro")} <span className="whitespace-nowrap text-ink">+351 923 539 458</span>.
        </p>
        <div className="mt-9">
          <ContactForm />
        </div>
      </Container>
    </section>
  );
}
