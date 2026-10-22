import { useTranslations } from "next-intl";
import { Container } from "@/components/ui/Container";
import { Button } from "@/components/ui/Button";

/**
 * Full-bleed homepage hero (Nike-style): a big edge-to-edge backdrop with the
 * oversized bold headline and CTAs anchored to the bottom. The headline
 * "Legends Never Fade." is a brand line and stays English in every locale;
 * supporting copy and CTAs are translated. Imagery is generic (no real brands).
 */
export function Hero() {
  const t = useTranslations("hero");

  return (
    <section className="grain relative flex min-h-[90vh] items-end overflow-hidden border-b border-line bg-ink">
      {/* Generic full-bleed backdrop (no real imagery). */}
      <div aria-hidden="true" className="absolute inset-0">
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(120% 90% at 70% 15%, #26262b 0%, #141417 45%, #0c0c0d 100%)",
          }}
        />
        <span className="display absolute -right-[8vw] top-1/2 -translate-y-1/2 select-none text-[42vw] leading-none text-bone/[0.035]">
          K0
        </span>
        {/* Legibility gradient under the text. */}
        <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/50 to-transparent" />
      </div>

      <Container className="relative z-10 pb-20 pt-40">
        <p className="mb-5 font-mono text-xs uppercase tracking-[0.3em] text-bone-dim">
          {t("eyebrow")}
        </p>

        <h1 className="display max-w-5xl text-[clamp(3.5rem,13vw,12rem)] text-bone">
          Legends
          <br />
          Never Fade.
        </h1>

        <p className="mt-7 max-w-xl text-base leading-relaxed text-bone-dim sm:text-lg">
          {t("supporting")}
        </p>

        <div className="mt-10 flex flex-wrap items-center gap-5">
          <Button href="/drops" size="lg">
            {t("ctaPrimary")}
          </Button>
          <Button href="/retro" variant="ghost" size="lg">
            {t("ctaSecondary")}
          </Button>
        </div>
      </Container>
    </section>
  );
}
