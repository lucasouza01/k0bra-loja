import { setRequestLocale } from "next-intl/server";
import { Hero } from "@/components/home/Hero";
import { ProductCatalog } from "@/components/catalog/ProductCatalog";
import { FeaturedTeams } from "@/components/home/FeaturedTeams";
import { RetroEditorial } from "@/components/home/RetroEditorial";
import { RecentlyShipped } from "@/components/home/RecentlyShipped";
import { BrandStatement } from "@/components/home/BrandStatement";
import { getAllProducts } from "@/lib/products";

// Products come from the database, so render on request.
export const dynamic = "force-dynamic";

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const products = await getAllProducts();

  return (
    <>
      <Hero />
      <ProductCatalog products={products} />
      <FeaturedTeams />
      <RetroEditorial />
      <RecentlyShipped />
      <BrandStatement />
    </>
  );
}
