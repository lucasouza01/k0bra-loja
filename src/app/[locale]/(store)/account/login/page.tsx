import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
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
  return <AccountPortal />;
}
