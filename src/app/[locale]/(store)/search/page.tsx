import { getTranslations, setRequestLocale } from "next-intl/server";
import { Container } from "@/components/ui/Container";
import { JerseyCard } from "@/components/ui/JerseyCard";
import { SearchBox } from "@/components/layout/SearchBox";
import { searchProducts } from "@/lib/products";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "search" });
  return { title: t("title") };
}

export default async function SearchPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string }>;
}) {
  const { locale } = await params;
  const { q } = await searchParams;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "search" });

  const query = (q ?? "").trim();
  const results = query ? await searchProducts(query) : [];

  return (
    <section className="py-16">
      <Container>
        <p className="eyebrow mb-4 text-mute">{t("eyebrow")}</p>
        <h1 className="display text-4xl text-ink sm:text-5xl">{t("title")}</h1>

        <div className="mt-8 max-w-xl">
          <SearchBox initialQuery={query} autoFocus suggest={false} />
        </div>

        {query ? (
          results.length > 0 ? (
            <>
              <p className="mt-10 font-mono text-[11px] uppercase tracking-[0.14em] text-faint">
                {t("resultsFor", { count: results.length, query })}
              </p>
              <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 lg:grid-cols-4">
                {results.map((jersey) => (
                  <JerseyCard key={jersey.id} jersey={jersey} />
                ))}
              </div>
            </>
          ) : (
            <p className="mt-10 border border-line bg-cloud p-8 text-center font-mono text-sm uppercase tracking-[0.12em] text-mute">
              {t("noResults", { query })}
            </p>
          )
        ) : (
          <p className="mt-10 text-sm text-mute">{t("prompt")}</p>
        )}
      </Container>
    </section>
  );
}
