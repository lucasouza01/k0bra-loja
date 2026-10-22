import { useTranslations } from "next-intl";
import { Container } from "@/components/ui/Container";

/** Short brand manifesto block. */
export function Manifesto() {
  const t = useTranslations("manifesto");

  return (
    <section className="border-y border-line bg-ink-800 py-24">
      <Container>
        <div className="grid gap-10 lg:grid-cols-[1fr_1fr] lg:items-center lg:gap-16">
          <div>
            <p className="mb-5 font-mono text-xs uppercase tracking-[0.28em] text-bone-dim">
              {t("eyebrow")}
            </p>
            <h2 className="display text-4xl text-bone sm:text-5xl md:text-6xl">
              {t("heading")}
            </h2>
          </div>
          <div className="space-y-5 text-base leading-relaxed text-bone-dim">
            <p>{t("body1")}</p>
            <p>{t("body2")}</p>
          </div>
        </div>
      </Container>
    </section>
  );
}
