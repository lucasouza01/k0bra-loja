import { setRequestLocale } from "next-intl/server";
import { Hero } from "@/components/home/Hero";
import { CategoryGrid } from "@/components/home/CategoryGrid";
import { FeaturedJerseys } from "@/components/home/FeaturedJerseys";
import { FeaturedTeams } from "@/components/home/FeaturedTeams";
import { RetroEditorial } from "@/components/home/RetroEditorial";
import { LatestArrivals } from "@/components/home/LatestArrivals";
import { BrandStatement } from "@/components/home/BrandStatement";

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
      <CategoryGrid />
      <FeaturedJerseys />
      <FeaturedTeams />
      <RetroEditorial />
      <LatestArrivals />
      <BrandStatement />
    </>
  );
}
