import { setRequestLocale } from "next-intl/server";
import { LegalArticle, pickLegalDoc } from "@/components/legal/LegalArticle";
import { TERMS_DOC } from "@/data/legal/terms";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  return { title: pickLegalDoc(TERMS_DOC, locale).title };
}

export default async function TermsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <LegalArticle doc={pickLegalDoc(TERMS_DOC, locale)} groupLabel="Legal" />;
}
