import { useTranslations } from "next-intl";
import { Container } from "@/components/ui/Container";
import { Button } from "@/components/ui/Button";
import { JerseyGraphic } from "@/components/ui/JerseyGraphic";
import type { Colorway } from "@/data/catalog";

const RETRO_A: Colorway = { primary: "#d8a52a", secondary: "#1f5130", number: "9", numberColor: "#1f5130", pattern: "hoops" };
const RETRO_B: Colorway = { primary: "#5e1f2a", secondary: "#7fb0d6", number: "6", numberColor: "#7fb0d6", pattern: "plain" };

/** Retro Football Culture — editorial heritage section on charcoal. */
export function RetroEditorial() {
  const t = useTranslations("retroEditorial");

  return (
    <section className="band bg-ink text-on-ink">
      <Container>
        <div className="grid items-center gap-12 py-24 lg:grid-cols-2">
          <div className="relative flex min-h-[320px] items-center justify-center">
            <div className="absolute left-[8%] top-[6%] h-[70%] w-[58%] opacity-45">
              <JerseyGraphic colorway={RETRO_B} seed="retro-b" className="h-full w-full" />
            </div>
            <div className="relative ml-[18%] h-[86%] w-[62%] max-w-[360px]">
              <JerseyGraphic colorway={RETRO_A} seed="retro-a" className="h-full w-full drop-shadow-2xl" />
            </div>
          </div>

          <div>
            <p className="eyebrow mb-5 text-on-ink-mute">{t("eyebrow")}</p>
            <h2 className="display text-4xl text-on-ink sm:text-5xl">{t("title")}</h2>
            <p className="mt-6 max-w-md text-base leading-relaxed text-on-ink-mute">{t("body")}</p>
            <div className="mt-9">
              <Button href="/retro" variant="onDark">
                {t("cta")}
              </Button>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
