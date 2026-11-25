import { setRequestLocale } from "next-intl/server";
import { LegalArticle, pickLegalDoc } from "@/components/legal/LegalArticle";
import { PRIVACY } from "@/data/legal/privacy";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  return { title: pickLegalDoc(PRIVACY, locale).title };
}

export default async function PrivacyPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <LegalArticle doc={pickLegalDoc(PRIVACY, locale)} groupLabel="Legal" />;
}
