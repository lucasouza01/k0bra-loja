/**
 * Per-product patch options. Every shirt offers "No patch" (the default). A club
 * also offers its domestic LEAGUE patch, and — only when it actually won a
 * continental trophy by that shirt's season — that trophy's patch. A national
 * team offers its World Cup patch (as champion, or as the tournament edition).
 * All of this is derived from real honours (see honours.ts) and gated by the
 * shirt's year, so nothing claims a title the team hadn't won yet.
 */
import { jerseyYear, type Jersey, type PatchId } from "./catalog";
import { deriveCollection, isCountry, CLUB_LEAGUE } from "@/lib/taxonomy";
import { CLUB_CONTINENTAL, CLUB_LEAGUE_FULL, NATION_WORLDCUP, TROPHY_RANK, WORLD_CUP_YEARS } from "./honours";

export type PatchOption = {
  id: PatchId;
  /** Proper-noun label (league / trophy). Absent for "none" (UI translates it). */
  label?: string;
};

type PatchInput = Pick<Jersey, "title" | "season" | "collection">;

function collectionKey(j: PatchInput): string {
  return (j.collection?.trim() || deriveCollection(j.title)).toLowerCase().trim();
}

/** The patch options available for this specific shirt (always includes "none"). */
export function patchesFor(j: PatchInput): PatchOption[] {
  const options: PatchOption[] = [{ id: "none" }];
  const key = collectionKey(j);
  const year = jerseyYear(j);
  const nation = isCountry(key) || isCountry(j.title);

  if (nation) {
    const wins = NATION_WORLDCUP[key] ?? [];
    const asChampion = wins.filter((y) => year === 0 || y <= year).sort((a, b) => b - a)[0];
    if (asChampion) options.push({ id: "continental", label: `World Cup ${asChampion} Winners` });
    else if (year > 0 && WORLD_CUP_YEARS.includes(year)) options.push({ id: "continental", label: `World Cup ${year}` });
    return options;
  }

  const league = CLUB_LEAGUE_FULL[key] ?? CLUB_LEAGUE[key];
  if (league) options.push({ id: "local", label: league });
  // The most prestigious continental trophy the club had already won by this
  // shirt's season (so e.g. Man City before 2022/23 gets no Champions League).
  const won = (CLUB_CONTINENTAL[key] ?? [])
    .filter((t) => year > 0 && year >= t.since)
    .sort((a, b) => (TROPHY_RANK[b.trophy] ?? 0) - (TROPHY_RANK[a.trophy] ?? 0))[0];
  if (won) options.push({ id: "continental", label: won.trophy });
  return options;
}

/** Resolve a chosen patch id to its label for this shirt, or null if that patch
 *  is not actually available for it (used to re-validate server-side). */
export function patchLabelFor(j: PatchInput, id: string): string | null {
  const opt = patchesFor(j).find((o) => o.id === id);
  if (!opt) return null;
  return opt.label ?? "No patch";
}
