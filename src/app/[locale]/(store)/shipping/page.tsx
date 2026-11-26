import { setRequestLocale } from "next-intl/server";
import { LegalArticle, pickLegalDoc } from "@/components/legal/LegalArticle";
import { SHIPPING_DOC } from "@/data/legal/shipping";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  return { title: pickLegalDoc(SHIPPING_DOC, locale).title };
}

export default async function ShippingPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <LegalArticle doc={pickLegalDoc(SHIPPING_DOC, locale)} groupLabel="Info" />;
}
