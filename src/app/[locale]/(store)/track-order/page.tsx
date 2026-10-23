import { getTranslations, setRequestLocale } from "next-intl/server";
import { Container } from "@/components/ui/Container";
import { TrackOrderForm } from "@/components/order/TrackOrderForm";
import { routing } from "@/i18n/routing";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "track" });
  return { title: t("title") };
}

export default async function TrackOrderPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "track" });

  return (
    <section className="py-16">
      <Container>
        <p className="eyebrow mb-3 text-mute">{t("eyebrow")}</p>
        <h1 className="display text-4xl text-ink sm:text-5xl">{t("title")}</h1>
        <p className="mt-5 max-w-xl text-base leading-relaxed text-mute">{t("lead")}</p>
        <div className="mt-10">
          <TrackOrderForm />
        </div>
      </Container>
    </section>
  );
}
