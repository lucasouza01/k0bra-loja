import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Container } from "@/components/ui/Container";
import { AccountPortal } from "@/components/account/AccountPortal";
import { getCurrentUser } from "@/lib/user-auth";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "account" });
  return { title: t("portalTitle") };
}

export default async function AccountLoginPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  // Already signed in → go straight to the dashboard.
  if (await getCurrentUser()) redirect("/account");
  const t = await getTranslations({ locale, namespace: "account" });

  return (
    <section className="py-16">
      <Container>
        <div className="mb-10 text-center">
          <p className="eyebrow mb-3 text-mute">{t("eyebrow")}</p>
          <h1 className="display text-4xl text-ink sm:text-5xl">{t("portalTitle")}</h1>
        </div>
        <AccountPortal />
      </Container>
    </section>
  );
}
