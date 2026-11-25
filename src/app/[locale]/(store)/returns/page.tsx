import { setRequestLocale } from "next-intl/server";
import { LegalArticle, pickLegalDoc } from "@/components/legal/LegalArticle";
import { RETURNS_DOC } from "@/data/legal/returns";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  return { title: pickLegalDoc(RETURNS_DOC, locale).title };
}

export default async function ReturnsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <LegalArticle doc={pickLegalDoc(RETURNS_DOC, locale)} groupLabel="Legal" />;
}
