import { useTranslations } from "next-intl";
import { Container } from "@/components/ui/Container";

/** Brand Statement — short statement celebrating football culture. */
export function BrandStatement() {
  const t = useTranslations("brand");

  return (
    <section className="py-28">
      <Container>
        <div className="mx-auto max-w-4xl text-center">
          <p className="eyebrow mb-6 text-mute">{t("eyebrow")}</p>
          <p className="display text-3xl leading-[1.05] text-ink sm:text-4xl md:text-5xl">
            {t("statement")}
          </p>
          <p className="mx-auto mt-8 max-w-xl text-base leading-relaxed text-mute">
            {t("body")}
          </p>
        </div>
      </Container>
    </section>
  );
}
