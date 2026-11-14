import { useTranslations } from "next-intl";
import { Container } from "@/components/ui/Container";
import { StarIcon, PlusIcon, ShieldIcon, ReturnIcon } from "@/components/ui/Icons";

const ITEMS = [
  { key: "quality", Icon: StarIcon },
  { key: "personalise", Icon: PlusIcon },
  { key: "secure", Icon: ShieldIcon },
  { key: "returns", Icon: ReturnIcon },
] as const;

/** Value-proposition bar under the hero (editorial reference). Copy is honest —
 *  reflects real features (personalisation, secure payment, returns policy). */
export function FeatureBar() {
  const t = useTranslations("features");
  return (
    <section className="border-b border-line bg-card">
      <Container>
        <div className="grid grid-cols-2 gap-x-6 gap-y-8 py-10 md:grid-cols-4 md:gap-x-10">
          {ITEMS.map(({ key, Icon }) => (
            <div key={key} className="flex items-start gap-3">
              <Icon width={20} height={20} className="mt-0.5 shrink-0 text-ice" />
              <div className="min-w-0">
                <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-ink">{t(`${key}.title`)}</p>
                <p className="mt-1.5 text-[12px] leading-relaxed text-mute">{t(`${key}.sub`)}</p>
              </div>
            </div>
          ))}
        </div>
      </Container>
    </section>
  );
}
