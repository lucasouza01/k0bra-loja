import { getTranslations, setRequestLocale } from "next-intl/server";
import { Container } from "@/components/ui/Container";
import { revolutPublicKey } from "@/lib/public-config";
import { CheckoutClient } from "@/components/checkout/CheckoutClient";
import { revolutConfigured } from "@/lib/revolut";
import { routing } from "@/i18n/routing";
import { getSettings } from "@/lib/settings";
import { bundleOn } from "@/data/catalog";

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
  const paymentEnabled = revolutConfigured();
  const bundle = bundleOn((await getSettings()).bundle3for120);

  return (
    <section className="bg-cloud/40 py-10 sm:py-16">
      <Container>
        <div className="mx-auto w-full max-w-2xl">
          <CheckoutClient paymentEnabled={paymentEnabled} bundle={bundle} revolutKey={revolutPublicKey()} />
        </div>
      </Container>
    </section>
  );
}
