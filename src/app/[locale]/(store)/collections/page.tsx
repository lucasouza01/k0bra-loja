import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Container } from "@/components/ui/Container";
import { GroupCard } from "@/components/collections/GroupCard";
import { listCollections, listLeagues } from "@/lib/collections";
import { alternatesFor } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "collections" });
  return { title: t("title"), alternates: alternatesFor(locale, "/collections") };
}

export default async function CollectionsIndexPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "collections" });
  const [collections, leagues] = await Promise.all([listCollections(), listLeagues()]);

  return (
    <section className="py-16">
      <Container>
        <p className="eyebrow mb-4 text-mute">{t("eyebrow")}</p>
        <h1 className="display text-5xl text-ink sm:text-6xl">{t("title")}</h1>
        <p className="mt-5 max-w-xl text-base leading-relaxed text-mute">{t("lead")}</p>

        {leagues.length > 0 && (
          <div className="mt-10">
            <h2 className="font-mono text-xs uppercase tracking-[0.16em] text-ink">{t("leagues")}</h2>
            <div className="mt-4 flex flex-wrap gap-2">
              {leagues.map((l) => (
                <Link
                  key={l.slug}
                  href={`/league/${l.slug}`}
                  className="border border-line-strong px-4 py-2 font-mono text-[11px] uppercase tracking-[0.1em] text-ink transition-colors hover:bg-ink hover:text-on-ink"
                >
                  {l.name} <span className="text-faint">({l.count})</span>
                </Link>
              ))}
            </div>
          </div>
        )}

        <div className="mt-12">
          <h2 className="font-mono text-xs uppercase tracking-[0.16em] text-ink">{t("groups")}</h2>
          {collections.length === 0 ? (
            <p className="mt-6 border border-line bg-cloud p-8 text-center font-mono text-sm uppercase tracking-[0.12em] text-mute">
              {t("empty")}
            </p>
          ) : (
            <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 lg:grid-cols-4">
              {collections.map((c) => (
                <GroupCard
                  key={c.slug}
                  href={`/collection/${c.slug}`}
                  card={c}
                  countLabel={t("count", { count: c.count })}
                />
              ))}
            </div>
          )}
        </div>
      </Container>
    </section>
  );
}
