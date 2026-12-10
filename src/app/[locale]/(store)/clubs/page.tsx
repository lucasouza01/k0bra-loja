import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Container } from "@/components/ui/Container";
import { GroupCard } from "@/components/collections/GroupCard";
import { listClubLeagues } from "@/lib/collections";
import { alternatesFor } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "browse" });
  return { title: t("clubs"), alternates: alternatesFor(locale, "/clubs") };
}

/** Clubs funnel — step 1: pick a league. */
export default async function ClubsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "browse" });
  const tc = await getTranslations({ locale, namespace: "collections" });
  const leagues = await listClubLeagues();

  return (
    <section className="py-16">
      <Container>
        <Link href="/jerseys" className="font-mono text-[11px] uppercase tracking-[0.12em] text-mute hover:text-ink">
          ← {t("back")}
        </Link>
        <h1 className="display mt-4 text-5xl text-ink sm:text-6xl">{t("clubs")}</h1>
        <p className="mt-4 font-mono text-[11px] uppercase tracking-[0.14em] text-faint">{t("chooseLeague")}</p>

        {leagues.length === 0 ? (
          <p className="mt-10 border border-line bg-cloud p-8 text-center font-mono text-sm uppercase tracking-[0.12em] text-mute">
            {tc("empty")}
          </p>
        ) : (
          <div className="mt-10 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 lg:grid-cols-4">
            {leagues.map((l) => (
              <GroupCard key={l.slug} href={`/league/${l.slug}`} card={l} countLabel={tc("count", { count: l.count })} />
            ))}
          </div>
        )}
      </Container>
    </section>
  );
}
