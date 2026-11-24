import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { LegalArticle } from "@/components/legal/LegalArticle";
import { RETURNS_DOC } from "@/data/legal/returns";

export const metadata: Metadata = { title: "Devoluções e Reembolsos" };

export default async function ReturnsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <LegalArticle doc={RETURNS_DOC} groupLabel="Legal" />;
}
