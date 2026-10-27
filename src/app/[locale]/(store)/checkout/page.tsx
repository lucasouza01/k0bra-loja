import { getTranslations, setRequestLocale } from "next-intl/server";
import { Container } from "@/components/ui/Container";
import { CheckoutClient } from "@/components/checkout/CheckoutClient";
import { revolutConfigured } from "@/lib/revolut";
import { routing } from "@/i18n/routing";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "checkout" });
  return { title: t("title") };
}

export default async function CheckoutPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "checkout" });
  const paymentEnabled = revolutConfigured();

  return (
    <section className="py-14">
      <Container>
        <p className="eyebrow mb-3 text-mute">{t("eyebrow")}</p>
        <h1 className="display text-4xl text-ink sm:text-5xl">{t("title")}</h1>
        {!paymentEnabled && (
          <div className="mt-5 border border-line-strong bg-cloud px-4 py-3">
            <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink">{t("previewBanner")}</p>
          </div>
        )}
        <div className="mt-10">
          <CheckoutClient paymentEnabled={paymentEnabled} />
        </div>
      </Container>
    </section>
  );
}
