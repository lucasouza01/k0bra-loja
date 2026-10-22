import { useTranslations } from "next-intl";
import { Container } from "@/components/ui/Container";
import { TruckIcon, ReturnIcon, ShieldIcon } from "@/components/ui/Icons";

const ITEMS = [
  { key: "shipping", Icon: TruckIcon },
  { key: "returns", Icon: ReturnIcon },
  { key: "secure", Icon: ShieldIcon },
] as const;

/** Trust strip: worldwide $5 shipping, 14-day returns, secure payment. */
export function TrustStrip() {
  const t = useTranslations("trust");

  return (
    <section className="border-y border-line">
      <Container>
        <ul className="grid grid-cols-1 divide-y divide-line sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          {ITEMS.map(({ key, Icon }) => (
            <li key={key} className="flex items-center gap-4 py-7 sm:px-6 sm:first:pl-0">
              <Icon width={28} height={28} className="shrink-0 text-accent" />
              <div>
                <p className="font-mono text-xs uppercase tracking-[0.12em] text-bone">
                  {t(`${key}.title`)}
                </p>
                <p className="mt-1 text-sm text-bone-dim">{t(`${key}.subtitle`)}</p>
              </div>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}
