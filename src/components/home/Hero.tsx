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

  return (
    <section className="relative overflow-hidden bg-ink text-on-ink">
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

          {/* Campaign visual: the store's own hero image when set, else original jersey artwork. */}
          <div className="relative order-1 flex min-h-[320px] items-center justify-center overflow-hidden lg:order-2 lg:min-h-full">
            {imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={imageUrl} alt="" className="h-full max-h-[70vh] w-full object-contain" />
            ) : (
              <>
                <div className="absolute h-[78%] w-[78%] translate-x-[14%] translate-y-[6%] opacity-40">
                  <JerseyGraphic colorway={HERO_BACK} seed="hero-back" className="h-full w-full" />
                </div>
                <div className="relative h-[92%] w-[88%] max-w-[460px] -translate-x-[6%]">
                  <JerseyGraphic colorway={HERO_FRONT} seed="hero-front" className="h-full w-full drop-shadow-2xl" />
                </div>
              </>
            )}
          </div>
        </div>
      </Container>
    </section>
  );
}
