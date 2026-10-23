import { notFound } from "next/navigation";
import { useTranslations } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Container } from "@/components/ui/Container";
import { JerseyCard } from "@/components/ui/JerseyCard";
import { LISTING_SLUGS, type Jersey } from "@/data/catalog";
import { getProductsForListing } from "@/lib/products";

export const dynamic = "force-dynamic";

const VALID = new Set<string>(LISTING_SLUGS);

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; listing: string }>;
}) {
  const { locale, listing } = await params;
  if (!VALID.has(listing)) return {};
  const t = await getTranslations({ locale, namespace: "listings" });
  return { title: t(`${listing}.title`) };
}

function ListingView({ slug, products }: { slug: string; products: Jersey[] }) {
  const t = useTranslations("listings");
  const tc = useTranslations("listingPage");

  return (
    <section className="py-16">
      <Container>
        <p className="eyebrow mb-4 text-mute">{tc("eyebrow")}</p>
        <h1 className="display text-5xl text-ink sm:text-6xl">{t(`${slug}.title`)}</h1>
        <p className="mt-5 max-w-xl text-base leading-relaxed text-mute">{t(`${slug}.lead`)}</p>

        {products.length > 0 ? (
          <div className="mt-12 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 lg:grid-cols-4">
            {products.map((jersey) => (
              <JerseyCard key={jersey.id} jersey={jersey} />
            ))}
          </div>
        ) : (
          <p className="mt-12 border border-line bg-cloud p-8 text-center font-mono text-sm uppercase tracking-[0.12em] text-mute">
            {tc("empty")}
          </p>
        )}
      </Container>
    </section>
  );
}

export default async function ListingPage({
  params,
}: {
  params: Promise<{ locale: string; listing: string }>;
}) {
  const { locale, listing } = await params;
  setRequestLocale(locale);
  if (!VALID.has(listing)) notFound();
  const products = await getProductsForListing(listing);
  return <ListingView slug={listing} products={products} />;
}
