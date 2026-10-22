import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Container } from "@/components/ui/Container";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { featuredTeams } from "@/data/catalog";

/** Featured Clubs & Countries — browse-by-team discovery with original crests. */
export function FeaturedTeams() {
  const t = useTranslations("teams");

  return (
    <section className="border-y border-line bg-cloud py-20">
      <Container>
        <SectionHeader eyebrow={t("eyebrow")} title={t("title")} className="border-line-strong/20" />
        <ul className="mt-10 grid grid-cols-3 gap-x-4 gap-y-8 sm:grid-cols-4 lg:grid-cols-8">
          {featuredTeams.map((team) => (
            <li key={team.id}>
              <Link
                href={team.type === "club" ? "/clubs" : "/national-teams"}
                className="group flex flex-col items-center text-center"
              >
                <span
                  className="flex h-20 w-20 items-center justify-center border border-black/10 font-mono text-xl font-bold transition-transform duration-300 group-hover:-translate-y-1"
                  style={{ backgroundColor: team.colors.bg, color: team.colors.fg, borderRadius: "9999px" }}
                  aria-hidden="true"
                >
                  {team.initials}
                </span>
                <span className="mt-3 text-xs font-semibold leading-tight text-ink">{team.name}</span>
                <span className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-faint">
                  {t(`type.${team.type}`)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}
