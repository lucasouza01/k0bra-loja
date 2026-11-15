import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Container } from "@/components/ui/Container";
import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "browse" });
  return { title: t("title") };
}

/**
 * All-jerseys funnel entry: pick Clubs or National Teams — as two image tiles
 * (admin-set photos, with a built-in default for Nations). Retro and non-retro
 * are not separated; each club/nation groups all of its shirts.
 */
export default async function JerseysBrowsePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "browse" });
  const settings = await getSettings();

  const tiles = [
    { href: "/clubs", label: t("clubs"), lead: t("clubsLead"), image: settings.browseClubsImageUrl || null },
    {
      href: "/national-teams",
      label: t("nations"),
      lead: t("nationsLead"),
      image: settings.browseNationsImageUrl || "/browse/nations.webp",
    },
  ];

  return (
    <section className="py-16">
      <Container>
        <h1 className="display text-5xl text-ink sm:text-6xl">{t("title")}</h1>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 sm:gap-5">
          {tiles.map((tile) => (
            <Link
              key={tile.href}
              href={tile.href}
              className="group relative flex aspect-[4/5] flex-col justify-end overflow-hidden border border-line bg-cloud p-7 text-on-ink sm:aspect-[3/4]"
            >
              {tile.image && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={tile.image}
                  alt=""
                  className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-black/10" aria-hidden />
              <div className="relative">
                <h2 className="display text-4xl text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.5)] sm:text-5xl">
                  {tile.label}
                </h2>
                <p className="mt-2 font-mono text-[11px] uppercase tracking-[0.14em] text-white/85">{tile.lead}</p>
                <span className="mt-3 inline-block font-mono text-[11px] uppercase tracking-[0.16em] text-white transition-transform group-hover:translate-x-1">
                  →
                </span>
              </div>
            </Link>
          ))}
        </div>
      </Container>
    </section>
  );
}
