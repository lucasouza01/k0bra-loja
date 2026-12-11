import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Container } from "@/components/ui/Container";
import { JerseyCard } from "@/components/ui/JerseyCard";
import { LoadMore } from "@/components/collections/LoadMore";
import { productsInCollection } from "@/lib/collections";
import { TeamRail } from "@/components/collections/TeamRail";
import { alternatesFor } from "@/lib/seo";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 24;

export async function generateMetadata({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params;
  const { name, items } = await productsInCollection(slug);
  if (items.length === 0) return {};
  const t = await getTranslations({ locale, namespace: "seo" });
  return {
    title: t("teamTitle", { name }),
    description: t("teamDescription", { name, count: items.length }),
    alternates: alternatesFor(locale, `/collection/${slug}`),
  };
}

export default async function CollectionPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; slug: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const { locale, slug } = await params;
  const { page } = await searchParams;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "collections" });
  const { name, items, related } = await productsInCollection(slug);
  const tl = await getTranslations({ locale, namespace: "listingPage" });
  if (items.length === 0) notFound();

  const totalPages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
  const current = Math.min(Math.max(1, Number(page) || 1), totalPages);
  const pageItems = items.slice(0, current * PAGE_SIZE);

  return (
    <section className="py-16">
      <Container>
        <Link href="/collections" className="font-mono text-[11px] uppercase tracking-[0.12em] text-mute hover:text-ink">
          ← {t("title")}
        </Link>
        <h1 className="display mt-4 text-5xl text-ink sm:text-6xl">{name}</h1>
        <p className="mt-4 font-mono text-[11px] uppercase tracking-[0.12em] text-faint">{t("count", { count: items.length })}</p>

        {related.length >= 2 && (
          <>
            <p className="mt-8 font-mono text-[11px] uppercase tracking-[0.12em] text-mute">{tl("relatedTeams")}</p>
            <TeamRail basePath={`/collection/${slug}`} teams={related} active={null} ariaLabel={tl("relatedTeams")} linkTo="page" />
          </>
        )}

        <div className="mt-10 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 lg:grid-cols-4">
          {pageItems.map((jersey) => (
            <JerseyCard key={jersey.id} jersey={jersey} />
          ))}
        </div>

        <LoadMore
          basePath={`/collection/${slug}`}
          current={current}
          total={totalPages}
          label={t("showing", { shown: pageItems.length, total: items.length })}
          more={t("loadMore")}
        />
      </Container>
    </section>
  );
}
