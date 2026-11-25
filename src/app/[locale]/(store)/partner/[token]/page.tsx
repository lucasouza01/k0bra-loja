import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Container } from "@/components/ui/Container";
import { PartnerTerms } from "@/components/partner/PartnerTerms";
import { PartnerDashboard } from "@/components/partner/PartnerDashboard";
import { PayoutDetailsForm } from "@/components/partner/PayoutDetailsForm";
import { getPartnerView, refLink } from "@/lib/affiliates";
import { AFFILIATE } from "@/data/affiliate";

export const dynamic = "force-dynamic";

// Private, unlisted page: never indexed, never linked from the nav or footer.
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "partner" });
  return { title: t("title"), robots: { index: false, follow: false } };
}

export default async function PartnerPage({ params }: { params: Promise<{ locale: string; token: string }> }) {
  const { locale, token } = await params;
  setRequestLocale(locale);
  const view = await getPartnerView(token);
  if (!view) notFound();
  const t = await getTranslations({ locale, namespace: "partner" });

  return (
    <section className="py-12 sm:py-16">
      <Container>
        <p className="eyebrow mb-3 text-mute">{t("private")}</p>
        <h1 className="display text-3xl text-ink sm:text-5xl">{t("hello", { handle: view.handle })}</h1>
        <p className="mt-4 max-w-2xl text-sm leading-relaxed text-mute">{t("intro")}</p>

        {!view.active ? (
          <p className="mt-10 border border-line bg-cloud px-6 py-10 text-sm text-mute">{t("ended")}</p>
        ) : !view.termsAccepted ? (
          <PartnerTerms token={token} />
        ) : (
          <>
            <PartnerDashboard
              code={view.code}
              link={refLink(view.code)}
              series={view.series}
              today={view.today}
              firstDay={view.firstDay}
              paidOrders={view.paidOrders}
              nextPayout={view.nextPayout}
              paidOutEur={view.paidOutEur}
              rules={AFFILIATE}
            />
            <PayoutDetailsForm
              token={token}
              initial={{ email: view.email ?? "", method: view.payoutMethod ?? "", details: view.payoutDetails ?? "" }}
            />
          </>
        )}
      </Container>
    </section>
  );
}
