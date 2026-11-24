import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { LegalArticle } from "@/components/legal/LegalArticle";
import { SHIPPING_DOC } from "@/data/legal/shipping";

export const metadata: Metadata = { title: "Informação de Envio" };

export default async function ShippingPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <LegalArticle doc={SHIPPING_DOC} groupLabel="Envios" />;
}
