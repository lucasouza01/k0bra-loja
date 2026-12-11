import { notFound } from "next/navigation";
import { useTranslations } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Container } from "@/components/ui/Container";
import { JerseyCard } from "@/components/ui/JerseyCard";
import { LoadMore } from "@/components/collections/LoadMore";
import { LISTING_SLUGS, toSlug, type Jersey } from "@/data/catalog";
import { getProductsForListing } from "@/lib/products";
import { salesByProduct } from "@/lib/sales";
import { famousFirst, teamName, teamsOf, type TeamChip } from "@/lib/ranking";
import { TeamRail } from "@/components/collections/TeamRail";
import { getCategoryBySlug, LISTING_TO_CATEGORY } from "@/lib/categories";
import { alternatesFor } from "@/lib/seo";
import { imgProps } from "@/lib/img";

export const dynamic = "force-dynamic";

const VALID = new Set<string>(LISTING_SLUGS);
const PAGE_SIZE = 24;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; listing: string }>;
}) {
  const { locale, listing } = await params;
  if (!VALID.has(listing)) return {};
  const t = await getTranslations({ locale, namespace: "listings" });
  return {
    title: t(`${listing}.title`),
    description: t.has(`${listing}.lead`) ? t(`${listing}.lead`) : undefined,
    alternates: alternatesFor(locale, `/${listing}`),
  };
}

function ListingView({
  slug,
  products,
  bannerUrl,
  current,
  total,
  count,
  basePath,
  teams,
  team,
}: {
  slug: string;
  products: Jersey[];
  bannerUrl?: string | null;
  current: number;
  total: number;
  /** All products in the listing (after the team filter). */
  count: number;
  basePath: string;
  teams: TeamChip[];
  team: TeamChip | null;
}) {
  const t = useTranslations("listings");
  const tc = useTranslations("listingPage");
  const tcoll = useTranslations("collections");

  return (
    <section className="py-16">
      <Container>
        {bannerUrl && (
          <div className="mb-10 aspect-[16/6] w-full overflow-hidden border border-line bg-cloud">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img {...imgProps(bannerUrl, "100vw", [720, 1080, 1600])} alt={t(`${slug}.title`)} fetchPriority="high" decoding="async" className="h-full w-full object-cover" />
          </div>
        )}
        <p className="eyebrow mb-4 text-mute">{tc("eyebrow")}</p>
        <h1 className="display text-5xl text-ink sm:text-6xl">{t(`${slug}.title`)}</h1>
        <p className="mt-5 max-w-xl text-base leading-relaxed text-mute">{t(`${slug}.lead`)}</p>

        <TeamRail
          basePath={basePath}
          teams={teams}
          active={team?.slug ?? null}
          allLabel={tc("allTeams")}
          ariaLabel={tc("teamsAria")}
        />
        {team && (
          <p className="mt-4 font-mono text-[11px] uppercase tracking-[0.12em] text-faint">
            {tc("showingTeam", { team: team.name, count: team.count })}
          </p>
        )}

        {products.length > 0 ? (
          <>
            <div className="mt-12 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 lg:grid-cols-4">
              {products.map((jersey) => (
                <JerseyCard key={jersey.id} jersey={jersey} />
              ))}
            </div>
            <LoadMore
              basePath={basePath}
              current={current}
              total={total}
              label={tcoll("showing", { shown: products.length, total: count })}
              more={tcoll("loadMore")}
              query={team ? `team=${encodeURIComponent(team.slug)}` : undefined}
            />
          </>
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
  searchParams,
}: {
  params: Promise<{ locale: string; listing: string }>;
  searchParams: Promise<{ page?: string; team?: string }>;
}) {
  const { locale, listing } = await params;
  const { page, team: teamParam } = await searchParams;
  setRequestLocale(locale);
  if (!VALID.has(listing)) notFound();
  const [all, sales] = await Promise.all([getProductsForListing(listing), salesByProduct()]);
  // Team row (most famous first) from the whole listing; then the optional
  // ?team= filter; then the most famous kits first.
  const teams = teamsOf(all);
  const team = teamParam ? (teams.find((t) => t.slug === teamParam) ?? null) : null;
  const products = famousFirst(team ? all.filter((p) => toSlug(teamName(p)) === team.slug) : all, sales);
  const catSlug = LISTING_TO_CATEGORY[listing];
  const category = catSlug ? await getCategoryBySlug(catSlug) : null;

  const totalPages = Math.max(1, Math.ceil(products.length / PAGE_SIZE));
  const current = Math.min(Math.max(1, Number(page) || 1), totalPages);
  const pageItems = products.slice(0, current * PAGE_SIZE);

  return (
    <ListingView
      slug={listing}
      products={pageItems}
      bannerUrl={category?.imageUrl}
      current={current}
      total={totalPages}
      count={products.length}
      basePath={`/${listing}`}
      teams={teams}
      team={team}
    />
  );
}
