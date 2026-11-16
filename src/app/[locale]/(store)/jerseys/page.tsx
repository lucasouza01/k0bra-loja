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
 * All-jerseys funnel entry: pick Clubs or National Teams. Rounded image cards —
 * stacked on mobile, side by side on desktop — with the label overlaid and a
 * decorative bookmark mark. Photos are admin-set (both ship a default). Retro
 * and non-retro are not separated; each club/nation groups all of its shirts.
 */
export default async function JerseysBrowsePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "browse" });
  const settings = await getSettings();

  const tiles = [
    { href: "/clubs", label: t("clubs"), image: settings.browseClubsImageUrl || "/browse/clubs.webp" },
    { href: "/national-teams", label: t("nations"), image: settings.browseNationsImageUrl || "/browse/nations.webp" },
  ];

  return (
    <section className="band bg-ink py-6 text-on-ink sm:py-10">
      <Container>
        <p className="mb-5 font-mono text-[11px] uppercase tracking-[0.2em] text-on-ink-mute">{t("title")}</p>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          {tiles.map((tile) => (
            <Link
              key={tile.href}
              href={tile.href}
              className="group relative flex aspect-[4/5] items-end overflow-hidden rounded-3xl border border-white/10 sm:aspect-[3/4]"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={tile.image}
                alt=""
                className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-black/20" aria-hidden />

              {/* Decorative bookmark mark (matches the reference; not interactive). */}
              <span
                aria-hidden
                className="pointer-events-none absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-full bg-black/55 text-white backdrop-blur-sm"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                  <path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1z" />
                </svg>
              </span>

              <h2 className="display relative z-10 p-6 text-3xl text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.55)] sm:text-4xl">
                {tile.label}
              </h2>
            </Link>
          ))}
        </div>
      </Container>
    </section>
  );
}
