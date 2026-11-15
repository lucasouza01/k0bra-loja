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
 * All-jerseys funnel entry: pick Clubs or National Teams. Two full-bleed image
 * tiles side by side (OFFCULTURE-style) with a small label, a corner emblem and
 * a bottom hairline. Photos are admin-set (Nations ships a default). Retro and
 * non-retro are not separated; each club/nation groups all of its shirts.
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
    <section className="band relative bg-ink text-on-ink">
      <Container>
        <p className="py-6 font-mono text-[11px] uppercase tracking-[0.2em] text-on-ink-mute">{t("title")}</p>
      </Container>

      {/* Full-bleed two-image row. */}
      <div className="relative grid grid-cols-2">
        {tiles.map((tile, i) => (
          <Link
            key={tile.href}
            href={tile.href}
            className={`group relative flex aspect-[3/4] items-end overflow-hidden sm:aspect-[4/5] ${i === 0 ? "border-r border-white/20" : ""}`}
          >
            {tile.image && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={tile.image}
                alt=""
                className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-black/15" aria-hidden />
            <span className="relative z-10 p-5 font-mono text-[12px] uppercase tracking-[0.2em] text-white drop-shadow-[0_1px_6px_rgba(0,0,0,0.6)] sm:p-7">
              {tile.label} <span aria-hidden>›</span>
            </span>
          </Link>
        ))}

        {/* Corner emblem + bottom hairline (reference details). */}
        <span className="absolute bottom-4 left-4 z-20 grid h-11 w-11 place-items-center rounded-full border border-white/45 font-mono text-[9px] tracking-[0.2em] text-white/90 sm:left-6">
          K0
        </span>
        <div className="absolute inset-x-0 bottom-0 z-10 h-px bg-white/60" aria-hidden />
      </div>
    </section>
  );
}
