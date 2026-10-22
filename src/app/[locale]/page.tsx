import { setRequestLocale } from "next-intl/server";
import { Hero } from "@/components/home/Hero";
import { CollectionGrid } from "@/components/home/CollectionGrid";
import { BestSellers } from "@/components/home/BestSellers";
import { Manifesto } from "@/components/home/Manifesto";
import { Reviews } from "@/components/home/Reviews";
import { TrustStrip } from "@/components/home/TrustStrip";
import { NewsletterSection } from "@/components/home/NewsletterSection";

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <>
      <Hero />
      <CollectionGrid />
      <BestSellers />
      <Manifesto />
      <Reviews />
      <TrustStrip />
      <NewsletterSection />
    </>
  );
}
