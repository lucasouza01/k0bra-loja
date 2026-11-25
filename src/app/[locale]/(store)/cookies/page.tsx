import { setRequestLocale } from "next-intl/server";
import { LegalArticle, pickLegalDoc } from "@/components/legal/LegalArticle";
import { COOKIES_DOC } from "@/data/legal/cookies";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  return { title: pickLegalDoc(COOKIES_DOC, locale).title };
}

export default async function CookiesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <LegalArticle doc={pickLegalDoc(COOKIES_DOC, locale)} groupLabel="Legal" />;
}
