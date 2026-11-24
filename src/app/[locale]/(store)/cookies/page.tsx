import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { LegalArticle } from "@/components/legal/LegalArticle";
import { COOKIES_DOC } from "@/data/legal/cookies";

export const metadata: Metadata = { title: "Política de Cookies" };

export default async function CookiesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <LegalArticle doc={COOKIES_DOC} groupLabel="Legal" />;
}
