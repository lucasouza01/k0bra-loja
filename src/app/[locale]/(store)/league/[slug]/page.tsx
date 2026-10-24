import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Container } from "@/components/ui/Container";
import { JerseyCard } from "@/components/ui/JerseyCard";
import { Pager } from "@/components/collections/Pager";
import { productsInLeague, collectionOf } from "@/lib/collections";
import { toSlug, type Jersey } from "@/data/catalog";
import { clubRank } from "@/lib/taxonomy";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 20;

export default async function LeaguePage({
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

  const { name, items } = await productsInLeague(slug);
  if (items.length === 0) notFound();

  // Order clubs by fame (famous first), keeping each club's jerseys together.
  const sorted = [...items].sort(
    (a, b) =>
      clubRank(collectionOf(a)) - clubRank(collectionOf(b)) ||
      collectionOf(a).localeCompare(collectionOf(b)) ||
      a.title.localeCompare(b.title),
  );
  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const current = Math.min(Math.max(1, Number(page) || 1), totalPages);
  const pageItems = sorted.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  // Split this page's items into consecutive club groups.
  const groups: { club: string; slug: string; items: Jersey[] }[] = [];
  for (const p of pageItems) {
    const club = collectionOf(p);
    const s = toSlug(club);
    const last = groups[groups.length - 1];
    if (last && last.slug === s) last.items.push(p);
    else groups.push({ club, slug: s, items: [p] });
  }

  return (
    <section className="py-16">
      <Container>
        <Link href="/collections" className="font-mono text-[11px] uppercase tracking-[0.12em] text-mute hover:text-ink">
          ← {t("title")}
        </Link>
        <h1 className="display mt-4 text-5xl text-ink sm:text-6xl">{name}</h1>
        <p className="mt-4 font-mono text-[11px] uppercase tracking-[0.12em] text-faint">{t("count", { count: items.length })}</p>

        <div className="mt-10 space-y-12">
          {groups.map((g) => (
            <div key={g.slug}>
              <div className="mb-5 flex items-center justify-between border-b border-line pb-3">
                <h2 className="font-mono text-sm uppercase tracking-[0.16em] text-ink">{g.club}</h2>
                <Link
                  href={`/collection/${g.slug}`}
                  className="font-mono text-[11px] uppercase tracking-[0.12em] text-mute hover:text-ink"
                >
                  {t("viewAll")} →
                </Link>
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 lg:grid-cols-4">
                {g.items.map((jersey) => (
                  <JerseyCard key={jersey.id} jersey={jersey} />
                ))}
              </div>
            </div>
          ))}
        </div>

        <Pager basePath={`/league/${slug}`} current={current} total={totalPages} label={t("pageOf", { current, total: totalPages })} />
      </Container>
    </section>
  );
}
