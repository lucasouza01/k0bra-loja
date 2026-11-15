import type { ComponentType, SVGProps } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Container } from "@/components/ui/Container";
import { JerseyIcon, JacketIcon, ShieldIcon, FlagIcon, ClockIcon } from "@/components/ui/Icons";

type Pill = { href: string; key: string; Icon: ComponentType<SVGProps<SVGSVGElement>> };

const PILLS: Pill[] = [
  { href: "/jerseys", key: "jerseys", Icon: JerseyIcon },
  { href: "/windbreakers", key: "windbreakers", Icon: JacketIcon },
  { href: "/clubs", key: "clubs", Icon: ShieldIcon },
  { href: "/national-teams", key: "national", Icon: FlagIcon },
  { href: "/retro", key: "retro", Icon: ClockIcon },
];

/** Quick category pills under the hero, each with an icon (horizontal scroll on mobile). */
export function CategoryPills() {
  const t = useTranslations("nav.links");
  return (
    <section className="border-b border-line bg-paper">
      <Container>
        <div className="no-scrollbar flex gap-2.5 overflow-x-auto py-5">
          {PILLS.map(({ href, key, Icon }) => (
            <Link
              key={href}
              href={href}
              className="group inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full border border-line-strong px-5 py-2.5 font-mono text-[11px] uppercase tracking-[0.12em] text-ink transition-colors hover:bg-ink hover:text-on-ink"
            >
              <Icon width={15} height={15} className="text-mute transition-colors group-hover:text-on-ink" />
              {t(key)}
            </Link>
          ))}
        </div>
      </Container>
    </section>
  );
}
