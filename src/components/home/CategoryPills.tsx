import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Container } from "@/components/ui/Container";

const PILLS = [
  { href: "/jerseys", key: "jerseys" },
  { href: "/windbreakers", key: "windbreakers" },
  { href: "/clubs", key: "clubs" },
  { href: "/national-teams", key: "national" },
  { href: "/retro", key: "retro" },
] as const;

/** Quick category pills under the hero (horizontal scroll on mobile). */
export function CategoryPills() {
  const t = useTranslations("nav.links");
  return (
    <section className="border-b border-line bg-paper">
      <Container>
        <div className="no-scrollbar flex gap-2.5 overflow-x-auto py-5">
          {PILLS.map((p) => (
            <Link
              key={p.href}
              href={p.href}
              className="shrink-0 whitespace-nowrap rounded-full border border-line-strong px-5 py-2.5 font-mono text-[11px] uppercase tracking-[0.12em] text-ink transition-colors hover:bg-ink hover:text-on-ink"
            >
              {t(p.key)}
            </Link>
          ))}
        </div>
      </Container>
    </section>
  );
}
