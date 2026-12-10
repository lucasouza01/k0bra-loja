import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Container } from "@/components/ui/Container";
import { GroupCard } from "@/components/collections/GroupCard";
import { listNationsByRegion } from "@/lib/collections";
import { alternatesFor } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "browse" });
  return { title: t("nations"), alternates: alternatesFor(locale, "/national-teams") };
}

/** Nations funnel: national teams grouped by region/continent. */
export default async function NationalTeamsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "browse" });
  const tc = await getTranslations({ locale, namespace: "collections" });
  const groups = await listNationsByRegion();

  return (
    <section className="py-16">
      <Container>
        <Link href="/jerseys" className="font-mono text-[11px] uppercase tracking-[0.12em] text-mute hover:text-ink">
          ← {t("back")}
        </Link>
        <h1 className="display mt-4 text-5xl text-ink sm:text-6xl">{t("nations")}</h1>
        <p className="mt-4 font-mono text-[11px] uppercase tracking-[0.14em] text-faint">{t("nationsLead")}</p>

        {groups.length === 0 ? (
          <p className="mt-10 border border-line bg-cloud p-8 text-center font-mono text-sm uppercase tracking-[0.12em] text-mute">
            {tc("empty")}
          </p>
        ) : (
          <div className="mt-12 space-y-14">
            {groups.map(({ region, nations }) => (
              <div key={region}>
                <h2 className="mb-5 border-b border-line pb-3 font-mono text-sm uppercase tracking-[0.16em] text-ink">
                  {t(`regions.${region}`)} <span className="text-faint">({nations.length})</span>
                </h2>
                <div className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 lg:grid-cols-4">
                  {nations.map((n) => (
                    <GroupCard
                      key={n.slug}
                      href={`/collection/${n.slug}`}
                      card={n}
                      countLabel={tc("count", { count: n.count })}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </Container>
    </section>
  );
}
