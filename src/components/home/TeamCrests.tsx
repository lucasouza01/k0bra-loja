import { Link } from "@/i18n/navigation";
import { Container } from "@/components/ui/Container";
import { SectionHeader } from "@/components/ui/SectionHeader";
import type { TeamTile } from "@/lib/home";

/**
 * "Browse by team" — featured clubs & nations taken from the real catalogue.
 * Crests are original initials-in-a-circle (never real club logos); each links
 * to that club/nation's collection page.
 */
export function TeamCrests({
  eyebrow,
  title,
  teams,
  clubLabel,
  nationLabel,
}: {
  eyebrow: string;
  title: string;
  teams: TeamTile[];
  clubLabel: string;
  nationLabel: string;
}) {
  if (teams.length === 0) return null;
  return (
    <section className="border-y border-line bg-cloud py-20">
      <Container>
        <SectionHeader eyebrow={eyebrow} title={title} className="border-line-strong/20" />
        <ul className="mt-10 grid grid-cols-3 gap-x-4 gap-y-8 sm:grid-cols-4 lg:grid-cols-8">
          {teams.map((team) => (
            <li key={`${team.kind}-${team.slug}`}>
              <Link href={`/collection/${team.slug}`} className="group flex flex-col items-center text-center">
                <span
                  className="flex h-20 w-20 items-center justify-center rounded-full border border-black/10 font-mono text-xl font-bold transition-transform duration-300 group-hover:-translate-y-1"
                  style={{ backgroundColor: team.bg, color: team.fg }}
                  aria-hidden="true"
                >
                  {team.initials}
                </span>
                <span className="mt-3 text-xs font-semibold leading-tight text-ink">{team.name}</span>
                <span className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-faint">
                  {team.kind === "club" ? clubLabel : nationLabel}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}
