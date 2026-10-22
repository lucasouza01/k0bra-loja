import { setRequestLocale } from "next-intl/server";
import { Hero } from "@/components/home/Hero";
import { ProductCatalog } from "@/components/catalog/ProductCatalog";
import { FeaturedTeams } from "@/components/home/FeaturedTeams";
import { RetroEditorial } from "@/components/home/RetroEditorial";
import { RecentlyShipped } from "@/components/home/RecentlyShipped";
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
      <ProductCatalog />
      <FeaturedTeams />
      <RetroEditorial />
      <RecentlyShipped />
      <BrandStatement />
    </>
  );
}
