import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Container } from "@/components/ui/Container";
import { Button } from "@/components/ui/Button";
import { JerseyGraphic } from "@/components/ui/JerseyGraphic";
import type { Colorway } from "@/data/catalog";

const HERO_FRONT: Colorway = { primary: "#c0392b", secondary: "#f6f5f1", number: "10", numberColor: "#f6f5f1", pattern: "plain" };
const HERO_BACK: Colorway = { primary: "#15402b", secondary: "#e8c558", number: "9", numberColor: "#f6f5f1", pattern: "plain" };

// Category pills overlaid on the campaign image (real storefront links).
const HERO_PILLS = [
  { href: "/jerseys", key: "jerseys" },
  { href: "/clubs", key: "clubs" },
  { href: "/national-teams", key: "national" },
  { href: "/retro", key: "retro" },
] as const;

/**
 * Cinematic campaign hero — a full-bleed dark editorial image with the brand
 * headline set large in the lower-left, category pills and a corner emblem
 * overlaid (OFFCULTURE-style). The headline "Built for the love of the game."
 * is a brand line and stays English in every locale; CTA/pills are translated.
 * The visual is the store's own uploaded photo (no real campaign imagery or
 * brands); with no image set it falls back to the original jersey artwork.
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
  const tn = useTranslations("nav.links");

  // With a hero image set: a full-bleed, edge-to-edge cinematic banner — the
  // photo covers the whole section, headline anchored bottom-left over a heavy
  // scrim, framed by a thin hairline at the bottom edge.
  const desktopSrc = imageUrl || mobileImageUrl;
  const mobileSrc = mobileImageUrl || imageUrl;
  if (desktopSrc) {
    return (
      <section className="band relative isolate flex min-h-[82vh] items-end overflow-hidden bg-black text-on-ink lg:min-h-screen">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={mobileSrc ?? ""} alt="" className="absolute inset-0 h-full w-full object-cover lg:hidden" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={desktopSrc ?? ""} alt="" className="absolute inset-0 hidden h-full w-full object-cover lg:block" />
        {/* Scrims: darken the bottom (headline) and the top (nav legibility). */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-black/55" aria-hidden />
        <div className="absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-black/70 to-transparent" aria-hidden />

        {/* Optional promo badge (admin-set, so the claim is the owner's). */}
        {badge && (
          <span className="absolute right-5 top-20 z-10 inline-flex items-center rounded-full bg-paper/95 px-4 py-2 font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-ink shadow-lg sm:right-8 sm:top-24">
            {badge}
          </span>
        )}

        {/* Corner emblem — echoes the reference's coin stamp. */}
        <span className="absolute bottom-6 left-5 z-10 hidden h-12 w-12 place-items-center rounded-full border border-white/45 font-mono text-[9px] tracking-[0.2em] text-white/90 sm:grid sm:left-8">
          K0
        </span>

        <Container>
          <div className="relative z-10 w-full pb-12 sm:pb-16">
            {/* Category pills over the image. */}
            <div className="no-scrollbar mb-6 flex gap-2.5 overflow-x-auto sm:mb-8">
              {HERO_PILLS.map((p) => (
                <Link
                  key={p.href}
                  href={p.href}
                  className="shrink-0 whitespace-nowrap rounded-full border border-white/40 px-5 py-2 font-mono text-[10px] uppercase tracking-[0.14em] text-white/90 backdrop-blur-sm transition-colors hover:border-white hover:bg-white hover:text-black"
                >
                  {tn(p.key)}
                </Link>
              ))}
            </div>

            <h1 className="display text-on-ink text-[clamp(2.5rem,8.5vw,6.75rem)]">
              Built for the
              <br />
              love of the game.
            </h1>

            <div className="mt-7 flex flex-wrap items-center gap-5">
              <Link
                href="/jerseys"
                className="inline-flex h-12 items-center justify-center rounded-full border border-white/70 bg-white px-8 text-sm font-semibold text-black transition-colors hover:bg-transparent hover:text-white"
              >
                {t("ctaPrimary")}
              </Link>
              <Link
                href="/retro"
                className="font-mono text-[11px] uppercase tracking-[0.16em] text-white/90 underline underline-offset-[6px] decoration-1 transition-all hover:decoration-2"
              >
                {t("ctaSecondary")}
              </Link>
            </div>
          </div>
        </Container>

        {/* Thin framing hairline at the bottom edge (reference detail). */}
        <div className="absolute inset-x-0 bottom-0 z-10 h-px bg-white/60" aria-hidden />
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
