import { useTranslations } from "next-intl";
import { Container } from "@/components/ui/Container";
import { Button } from "@/components/ui/Button";

/**
 * Homepage hero. Dark, raw, high-contrast with a subtle grain overlay and an
 * oversized condensed headline. The headline "Legends Never Fade." is a brand
 * line and stays in English across every locale; the supporting copy and CTAs
 * are translated.
 */
export function Hero() {
  const t = useTranslations("hero");

  return (
    <section className="grain relative overflow-hidden border-b border-line bg-ink">
      {/* Accent glow behind the headline. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-0 h-[480px] w-[480px] -translate-x-1/2 rounded-full bg-accent/10 blur-[120px]"
      />
      <Container className="relative z-10 flex min-h-[78vh] flex-col justify-center py-24">
        <p className="mb-5 font-mono text-xs uppercase tracking-[0.28em] text-bone-dim">
          {t("eyebrow")}
        </p>

        <h1 className="display max-w-5xl text-[clamp(3.25rem,11vw,10rem)] text-bone">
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
