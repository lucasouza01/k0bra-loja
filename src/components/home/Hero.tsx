import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Container } from "@/components/ui/Container";
import { Button } from "@/components/ui/Button";
import { JerseyGraphic } from "@/components/ui/JerseyGraphic";
import { cn } from "@/lib/cn";
import type { Colorway } from "@/data/catalog";

const HERO_FRONT: Colorway = { primary: "#c0392b", secondary: "#f6f5f1", number: "10", numberColor: "#f6f5f1", pattern: "plain" };
const HERO_BACK: Colorway = { primary: "#15402b", secondary: "#e8c558", number: "9", numberColor: "#f6f5f1", pattern: "plain" };

/**
 * Campaign hero — an asymmetric two-image collage over a dark band with a
 * caption block (brand headline + catalog link), SOUL-style. The headline
 * "Built for the love of the game." is a brand line and stays English in every
 * locale; the CTA is translated. Visuals are the store's own uploaded photos
 * (no real campaign imagery or brands); with no image set it falls back to the
 * jersey artwork. A single uploaded image renders as one full-bleed tile.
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

  // Two distinct uploaded photos → asymmetric collage; one → a single tile.
  const a = imageUrl || mobileImageUrl;
  const b = mobileImageUrl || imageUrl;
  const two = Boolean(a && b && a !== b);
  if (a) {
    return (
      // Pull up under the (transparent) navbar so the image sits behind it.
      <section className="band relative isolate -mt-16 overflow-hidden bg-ink text-on-ink">
        {/* Asymmetric image collage. */}
        <div className={cn("grid h-[72vh] sm:h-[86vh]", two ? "grid-cols-5" : "grid-cols-1")}>
          <div className={cn("relative overflow-hidden", two && "col-span-3")}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={a} alt="" fetchPriority="high" decoding="async" className="h-full w-full object-cover" />
          </div>
          {two && (
            <div className="relative col-span-2 overflow-hidden border-l border-line-dark">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={b ?? ""} alt="" decoding="async" className="h-full w-full object-cover" />
            </div>
          )}
        </div>

        {/* Optional promo badge (admin-set). */}
        {badge && (
          <span className="absolute right-4 top-4 z-10 inline-flex items-center rounded-full bg-paper/95 px-4 py-2 font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-ink shadow-lg sm:right-6 sm:top-6">
            {badge}
          </span>
        )}

        {/* Headline over the image — handwritten cursive, no solid block. */}
        <div className="absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/80 via-black/25 to-transparent pt-28">
          <Container>
            <div className="pb-10 sm:pb-14">
              <h1 className="text-white text-[clamp(2.25rem,7vw,4rem)] uppercase leading-[0.95] drop-shadow-[0_2px_12px_rgba(0,0,0,0.55)] [font-family:var(--font-universal),serif]">
                Built for the love
                <br />
                of the game.
              </h1>
              <p className="mt-3 max-w-md text-[13px] leading-relaxed text-white/85 drop-shadow-[0_1px_6px_rgba(0,0,0,0.6)] sm:text-sm">
                {t("supporting")}
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
                <Link
                  href="/retro"
                  className="inline-flex h-11 items-center gap-2 bg-white px-5 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-black transition-colors hover:bg-white/85"
                >
                  {t("ctaSecondary")}
                  <span aria-hidden>→</span>
                </Link>
                <Link
                  href="/jerseys"
                  className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.18em] text-white underline underline-offset-[6px] decoration-1 transition-all hover:decoration-2"
                >
                  {t("ctaPrimary")}
                </Link>
              </div>
            </div>
          </Container>
        </div>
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
            <p className="mt-5 max-w-md text-sm leading-relaxed text-on-ink-mute">{t("supporting")}</p>
            <div className="mt-9 flex flex-wrap items-center gap-6">
              <Button href="/retro" size="lg" variant="onDark">
                {t("ctaSecondary")}
              </Button>
              <Link
                href="/jerseys"
                className="font-mono text-sm uppercase tracking-[0.14em] text-on-ink underline underline-offset-[6px] decoration-1 transition-all hover:decoration-2"
              >
                {t("ctaPrimary")}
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
