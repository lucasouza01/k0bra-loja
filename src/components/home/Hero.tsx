import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Container } from "@/components/ui/Container";
import { Button } from "@/components/ui/Button";
import { JerseyGraphic } from "@/components/ui/JerseyGraphic";
import type { Colorway } from "@/data/catalog";

const HERO_FRONT: Colorway = { primary: "#c0392b", secondary: "#f6f5f1", number: "10", numberColor: "#f6f5f1", pattern: "plain" };
const HERO_BACK: Colorway = { primary: "#15402b", secondary: "#e8c558", number: "9", numberColor: "#f6f5f1", pattern: "plain" };

/**
 * Editorial campaign hero on a charcoal full-bleed panel. The headline
 * "Built for the love of the game." is a brand line and stays English in every
 * locale; supporting copy and CTAs are translated. Visual is original jersey
 * artwork (no real campaign imagery or brands).
 */
export function Hero({
  imageUrl,
  mobileImageUrl,
  badge,
}: {
  imageUrl?: string | null;
  mobileImageUrl?: string | null;
  badge?: string | null;
}) {
  const t = useTranslations("hero");

  // With a hero image set: a full-bleed, edge-to-edge campaign banner (the photo
  // covers the whole section) with the headline + CTAs overlaid and a gradient
  // scrim for legibility — Nike-style.
  const desktopSrc = imageUrl || mobileImageUrl;
  const mobileSrc = mobileImageUrl || imageUrl;
  if (desktopSrc) {
    return (
      <section className="band relative isolate flex min-h-[78vh] items-end justify-center overflow-hidden bg-ink text-on-ink lg:min-h-[90vh]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={mobileSrc ?? ""} alt="" className="absolute inset-0 h-full w-full object-cover lg:hidden" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={desktopSrc ?? ""} alt="" className="absolute inset-0 hidden h-full w-full object-cover lg:block" />
        {/* Scrim: even darkening so centred text stays readable. */}
        <div className="absolute inset-0 bg-gradient-to-t from-ink/80 via-ink/25 to-ink/40" aria-hidden />

        {/* Optional promo badge (admin-set, so the claim is the owner's). */}
        {badge && (
          <span className="absolute bottom-5 right-5 z-10 inline-flex items-center rounded-full bg-paper/95 px-4 py-2 font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-ink shadow-lg sm:bottom-8 sm:right-8">
            {badge}
          </span>
        )}

        <Container>
          <div className="relative z-10 mx-auto flex max-w-2xl flex-col items-center pb-14 text-center sm:pb-20">
            <h1 className="text-[clamp(1.5rem,3.6vw,2.75rem)] italic leading-[1.05] text-on-ink [font-family:var(--font-fancy),serif]">
              For the love of the game.
            </h1>
            <Link
              href="/jerseys"
              className="mt-6 inline-flex h-12 items-center justify-center rounded-full bg-paper px-9 text-sm font-semibold text-ink transition-colors hover:bg-on-ink"
            >
              {t("ctaPrimary")}
            </Link>
          </div>
        </Container>
      </section>
    );
  }

  // No image → original split layout with the generated jersey artwork.
  return (
    <section className="band relative overflow-hidden bg-ink text-on-ink">
      <Container>
        <div className="grid items-center gap-10 py-16 lg:min-h-[82vh] lg:grid-cols-[1.05fr_0.95fr] lg:gap-6 lg:py-0">
          <div className="order-2 lg:order-1">
            <p className="eyebrow mb-6 text-on-ink-mute">{t("eyebrow")}</p>
            <h1 className="display text-[clamp(2.75rem,7.5vw,6.5rem)] text-on-ink">
              Built for the
              <br />
              love of the
              <br />
              game.
            </h1>
            <p className="mt-7 max-w-md text-base leading-relaxed text-on-ink-mute sm:text-lg">
              {t("supporting")}
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-6">
              <Button href="/jerseys" size="lg" variant="onDark">
                {t("ctaPrimary")}
              </Button>
              <Link
                href="/retro"
                className="font-mono text-sm uppercase tracking-[0.14em] text-on-ink underline underline-offset-[6px] decoration-1 transition-all hover:decoration-2"
              >
                {t("ctaSecondary")}
              </Link>
            </div>
          </div>

          {/* Campaign visual: original jersey artwork (shown when no hero photo is set). */}
          <div className="relative order-1 flex min-h-[320px] items-center justify-center overflow-hidden lg:order-2 lg:min-h-full">
            <div className="absolute h-[78%] w-[78%] translate-x-[14%] translate-y-[6%] opacity-40">
              <JerseyGraphic colorway={HERO_BACK} seed="hero-back" className="h-full w-full" />
            </div>
            <div className="relative h-[92%] w-[88%] max-w-[460px] -translate-x-[6%]">
              <JerseyGraphic colorway={HERO_FRONT} seed="hero-front" className="h-full w-full drop-shadow-2xl" />
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
