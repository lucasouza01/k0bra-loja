import { notFound } from "next/navigation";
import { useTranslations } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { Container } from "@/components/ui/Container";
import { ProductCard } from "@/components/ui/ProductCard";
import { bestSellers, collections } from "@/data/placeholder";

const VALID = new Set(collections.map((c) => c.id));

/** Pre-render every collection for every locale. */
export function generateStaticParams() {
  return routing.locales.flatMap((locale) =>
    collections.map((c) => ({ locale, collection: c.slug })),
  );
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; collection: string }>;
}) {
  const { locale, collection } = await params;
  if (!VALID.has(collection)) return {};
  const t = await getTranslations({ locale, namespace: "nav.links" });
  return { title: t(collection) };
}

/** Inner (sync) view so we can use the `useTranslations` hook. */
function CollectionView({ slug }: { slug: string }) {
  const t = useTranslations("collectionPage");
  const tnav = useTranslations("nav.links");
  const tcol = useTranslations("collections.items");
  const tbadge = useTranslations("badges");

  const products = bestSellers.filter((p) => p.collection === slug);

  return (
    <section className="py-20">
      <Container>
        <p className="mb-4 font-mono text-xs uppercase tracking-[0.2em] text-bone-dim">
          {t("eyebrow")}
        </p>
        <h1 className="display text-5xl text-bone sm:text-6xl">{tnav(slug)}</h1>
        <p className="mt-5 max-w-xl text-base leading-relaxed text-bone-dim">
          {tcol(slug)}
        </p>

        {products.length > 0 ? (
          <div className="mt-12 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
            {products.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                href={`/${slug}`}
                badgeLabel={product.badge ? tbadge(product.badge) : undefined}
              />
            ))}
          </div>
        ) : (
          <p className="mt-12 border border-line bg-ink-800 p-8 text-center font-mono text-sm uppercase tracking-[0.14em] text-bone-dim">
            {t("empty")}
          </p>
        )}

        <div className="mt-10 border border-line bg-ink-800 p-6">
          <p className="font-mono text-xs uppercase tracking-[0.14em] text-bone-faint">
            {t("note")}
          </p>
        </div>
      </Container>
    </section>
  );
}

export default async function CollectionPage({
  params,
}: {
  params: Promise<{ locale: string; collection: string }>;
}) {
  const { locale, collection } = await params;
  setRequestLocale(locale);
  if (!VALID.has(collection)) notFound();
  return <CollectionView slug={collection} />;
}
