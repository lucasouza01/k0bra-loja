import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Container } from "@/components/ui/Container";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "browse" });
  return { title: t("title") };
}

/**
 * All-jerseys funnel entry: pick Clubs or National Teams. Retro and non-retro
 * are not separated — each club/nation groups all of its shirts.
 */
export default async function JerseysBrowsePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "browse" });

  const tiles = [
    { href: "/clubs", label: t("clubs"), lead: t("clubsLead") },
    { href: "/national-teams", label: t("nations"), lead: t("nationsLead") },
  ];

  return (
    <section className="py-16">
      <Container>
        <h1 className="display text-5xl text-ink sm:text-6xl">{t("title")}</h1>
        <div className="mt-10 grid gap-5 sm:grid-cols-2">
          {tiles.map((tile) => (
            <Link
              key={tile.href}
              href={tile.href}
              className="group flex min-h-[220px] flex-col justify-end border border-line bg-cloud p-7 transition-colors hover:border-line-strong sm:min-h-[320px]"
            >
              <h2 className="display text-3xl text-ink sm:text-5xl">{tile.label}</h2>
              <p className="mt-2 font-mono text-[11px] uppercase tracking-[0.14em] text-faint">{tile.lead}</p>
              <span className="mt-4 font-mono text-[11px] uppercase tracking-[0.16em] text-ink transition-transform group-hover:translate-x-1">
                →
              </span>
            </Link>
          ))}
        </div>
      </Container>
    </section>
  );
}
