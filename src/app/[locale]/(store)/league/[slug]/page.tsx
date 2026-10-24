import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Container } from "@/components/ui/Container";
import { JerseyCard } from "@/components/ui/JerseyCard";
import { productsInLeague, collectionOf } from "@/lib/collections";
import { toSlug, type Jersey } from "@/data/catalog";
import { clubRank } from "@/lib/taxonomy";

export const dynamic = "force-dynamic";

const PER_CLUB = 4; // show the four main jerseys per club; the rest via "view all"

export default async function LeaguePage({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "collections" });

  const { name, items } = await productsInLeague(slug);
  if (items.length === 0) notFound();

  // Group every jersey by club, famous clubs first.
  const sorted = [...items].sort(
    (a, b) =>
      clubRank(collectionOf(a)) - clubRank(collectionOf(b)) ||
      collectionOf(a).localeCompare(collectionOf(b)) ||
      a.title.localeCompare(b.title),
  );
  const groups: { club: string; slug: string; items: Jersey[] }[] = [];
  for (const p of sorted) {
    const club = collectionOf(p);
    const s = toSlug(club);
    const last = groups[groups.length - 1];
    if (last && last.slug === s) last.items.push(p);
    else groups.push({ club, slug: s, items: [p] });
  }
  // Within each club, show the main ones first (those with a real photo).
  for (const g of groups) {
    g.items.sort((a, b) => Number(!!b.imageUrl) - Number(!!a.imageUrl));
  }

  return (
    <section className="py-16">
      <Container>
        <Link href="/collections" className="font-mono text-[11px] uppercase tracking-[0.12em] text-mute hover:text-ink">
          ← {t("title")}
        </Link>
        <h1 className="display mt-4 text-5xl text-ink sm:text-6xl">{name}</h1>
        <p className="mt-4 font-mono text-[11px] uppercase tracking-[0.12em] text-faint">
          {t("count", { count: items.length })}
        </p>

        <div className="mt-12 space-y-14">
          {groups.map((g) => (
            <div key={g.slug}>
              <div className="mb-5 flex items-center justify-between border-b border-line pb-3">
                <h2 className="font-mono text-sm uppercase tracking-[0.16em] text-ink">
                  {g.club} <span className="text-faint">({g.items.length})</span>
                </h2>
                <Link
                  href={`/collection/${g.slug}`}
                  className="font-mono text-[11px] uppercase tracking-[0.12em] text-mute hover:text-ink"
                >
                  {t("viewAll")} →
                </Link>
              </div>
              {/* All clubs show at once; each club's jerseys are a carousel on mobile, a grid on desktop. */}
              <ul className="no-scrollbar flex snap-x gap-4 overflow-x-auto pb-2 lg:grid lg:grid-cols-4 lg:gap-x-4 lg:gap-y-10 lg:overflow-visible lg:pb-0">
                {g.items.slice(0, PER_CLUB).map((jersey) => (
                  <li key={jersey.id} className="w-[66%] shrink-0 snap-start sm:w-[42%] md:w-[30%] lg:w-auto">
                    <JerseyCard jersey={jersey} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Container>
    </section>
  );
}
