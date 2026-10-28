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
export function Hero({ imageUrl }: { imageUrl?: string | null }) {
  const t = useTranslations("hero");

  // With a hero image set: a full-bleed, edge-to-edge campaign banner (the photo
  // covers the whole section) with the headline + CTAs overlaid and a gradient
  // scrim for legibility — Nike-style.
  if (imageUrl) {
    return (
      <section className="band relative isolate flex min-h-[78vh] items-center justify-center overflow-hidden bg-ink text-on-ink lg:min-h-[90vh]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={imageUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
        {/* Scrim: even darkening so centred text stays readable. */}
        <div className="absolute inset-0 bg-gradient-to-t from-ink/80 via-ink/25 to-ink/40" aria-hidden />
        <Container>
          <div className="relative z-10 mx-auto flex max-w-2xl flex-col items-center text-center">
            <p className="eyebrow mb-4 text-on-ink/80">{t("eyebrow")}</p>
            <h1 className="display text-[clamp(2.5rem,7vw,6rem)] leading-[0.95] text-on-ink">
              Built for the
              <br />
              love of the game.
            </h1>
            <p className="mt-6 max-w-md text-base leading-relaxed text-on-ink/90 sm:text-lg">{t("supporting")}</p>
            <div className="mt-8 flex flex-col items-center gap-4">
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
