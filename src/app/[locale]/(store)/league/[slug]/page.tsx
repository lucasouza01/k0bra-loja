import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Container } from "@/components/ui/Container";
import { GroupCard } from "@/components/collections/GroupCard";
import { clubsInLeague } from "@/lib/collections";
import { alternatesFor } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params;
  const { name, clubs } = await clubsInLeague(slug);
  if (clubs.length === 0) return {};
  const t = await getTranslations({ locale, namespace: "seo" });
  return {
    title: t("leagueTitle", { name }),
    description: t("leagueDescription", { name }),
    alternates: alternatesFor(locale, `/league/${slug}`),
  };
}

/** Clubs funnel — step 2: the clubs inside a league. Each → the club's shirts. */
export default async function LeaguePage({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "browse" });
  const tc = await getTranslations({ locale, namespace: "collections" });

  const { name, clubs } = await clubsInLeague(slug);
  if (clubs.length === 0) notFound();

  return (
    <section className="py-16">
      <Container>
        <Link href="/clubs" className="font-mono text-[11px] uppercase tracking-[0.12em] text-mute hover:text-ink">
          ← {t("clubs")}
        </Link>
        <h1 className="display mt-4 text-5xl text-ink sm:text-6xl">{name}</h1>
        <p className="mt-4 font-mono text-[11px] uppercase tracking-[0.14em] text-faint">{t("pickClub")}</p>

        <div className="mt-10 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 lg:grid-cols-4">
          {clubs.map((c) => (
            <GroupCard key={c.slug} href={`/collection/${c.slug}`} card={c} countLabel={tc("count", { count: c.count })} />
          ))}
        </div>
      </Container>
    </section>
  );
}
