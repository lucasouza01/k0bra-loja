import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Container } from "@/components/ui/Container";
import { Button } from "@/components/ui/Button";
import { JerseyGraphic } from "@/components/ui/JerseyGraphic";
import { StarIcon, ArrowRightIcon } from "@/components/ui/Icons";
import { cn } from "@/lib/cn";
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
  rating = 0,
  reviewCount = 0,
}: {
  imageUrl?: string | null;
  mobileImageUrl?: string | null;
  rating?: number;
  reviewCount?: number;
}) {
  const t = useTranslations("hero");

  // With a hero image set: a full-bleed, edge-to-edge campaign banner (the photo
  // covers the whole section) with the headline + CTAs overlaid and a gradient
  // scrim for legibility — Nike-style.
  const desktopSrc = imageUrl || mobileImageUrl;
  const mobileSrc = mobileImageUrl || imageUrl;
  if (desktopSrc) {
    return (
      <section className="band relative isolate flex min-h-[80vh] items-end overflow-hidden bg-ink text-on-ink lg:min-h-[92vh]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={mobileSrc ?? ""} alt="" className="absolute inset-0 h-full w-full object-cover lg:hidden" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={desktopSrc ?? ""} alt="" className="absolute inset-0 hidden h-full w-full object-cover lg:block" />
        {/* Scrim */}
        <div className="absolute inset-0 bg-gradient-to-t from-ink/85 via-ink/30 to-ink/45" aria-hidden />

        {/* Editorial vertical grid lines */}
        <div className="pointer-events-none absolute inset-0 z-[5] mx-auto hidden max-w-6xl grid-cols-4 sm:grid" aria-hidden>
          <div className="border-l border-on-ink/10" />
          <div className="border-l border-on-ink/10" />
          <div className="border-l border-on-ink/10" />
          <div className="border-x border-on-ink/10" />
        </div>

        {/* Giant faint brand wordmark behind */}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-[-1.5%] z-[4] select-none text-center text-[22vw] font-black uppercase leading-none tracking-tighter text-on-ink/[0.06] [font-family:var(--font-display)]"
        >
          K0bra
        </span>

        {/* Corner metadata labels */}
        <div className="pointer-events-none absolute inset-0 z-[6]" aria-hidden>
          <span className="absolute left-5 top-5 font-mono text-[10px] uppercase tracking-[0.2em] text-on-ink/55 sm:left-7 sm:top-7">K0bra — Football</span>
          <span className="absolute right-5 top-5 font-mono text-[10px] uppercase tracking-[0.2em] text-on-ink/55 sm:right-7 sm:top-7">SZN 25/26</span>
          <span className="absolute bottom-5 left-5 font-mono text-[10px] uppercase tracking-[0.2em] text-on-ink/45 sm:bottom-7 sm:left-7">EU · Worldwide</span>
          <span className="absolute bottom-5 right-5 font-mono text-[10px] uppercase tracking-[0.2em] text-on-ink/45 sm:bottom-7 sm:right-7">№ 01</span>
        </div>

        <Container>
          <div className="relative z-10 flex flex-col items-start pb-16 sm:pb-24">
            {reviewCount > 0 && (
              <div className="mb-5 flex items-center gap-2.5">
                <span className="flex gap-0.5">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <StarIcon key={n} width={14} height={14} className={cn(n <= Math.round(rating) ? "text-ice" : "text-on-ink/25")} />
                  ))}
                </span>
                <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-on-ink/70">
                  {t("reviewsLine", { count: reviewCount })}
                </span>
              </div>
            )}

            <h1 className="max-w-3xl text-[clamp(1.75rem,4.6vw,3.6rem)] italic leading-[1.02] text-on-ink [font-family:var(--font-fancy),serif]">
              For the love of the game.
            </h1>

            <div className="mt-7 hidden flex-wrap items-center gap-3 sm:flex">
              <Link
                href="/jerseys"
                className="group inline-flex h-12 items-center gap-3 rounded-full bg-ice py-1 pl-6 pr-1.5 text-sm font-semibold text-[#06090e] transition-[filter] hover:brightness-110"
              >
                {t("ctaPrimary")}
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#06090e] text-ice transition-transform group-hover:translate-x-0.5">
                  <ArrowRightIcon width={16} height={16} />
                </span>
              </Link>
              <Link
                href="/collections"
                className="inline-flex h-12 items-center rounded-full border border-on-ink/25 px-6 text-sm font-medium text-on-ink transition-colors hover:bg-on-ink/10"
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
