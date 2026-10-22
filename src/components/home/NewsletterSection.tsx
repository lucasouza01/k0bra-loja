import { useTranslations } from "next-intl";
import { Container } from "@/components/ui/Container";
import { NewsletterForm } from "@/components/layout/NewsletterForm";

/** Homepage newsletter signup (UI only). */
export function NewsletterSection() {
  const t = useTranslations("newsletter");

  return (
    <section className="grain relative overflow-hidden py-24">
      <Container className="relative z-10 flex max-w-2xl flex-col items-center text-center">
        <p className="mb-4 font-mono text-xs uppercase tracking-[0.28em] text-bone-dim">
          {t("eyebrow")}
        </p>
        <h2 className="display text-4xl text-bone sm:text-5xl">{t("title")}</h2>
        <p className="mt-5 max-w-md text-base leading-relaxed text-bone-dim">
          {t("subtitle")}
        </p>
        <div className="mt-8 w-full max-w-md">
          <NewsletterForm />
        </div>
        <p className="mt-4 font-mono text-[11px] uppercase tracking-[0.12em] text-bone-faint">
          {t("disclaimer")}
        </p>
      </Container>
    </section>
  );
}
