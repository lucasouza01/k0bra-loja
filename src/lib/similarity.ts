/**
 * Smart "goes well with" engine for jerseys — pure and deterministic (no DB, no
 * AI), so it works everywhere: the PDP recommendations, the post-purchase
 * upsell and as the candidate shortlist the optional Claude re-ranker sees.
 *
 * A candidate's score adds up what a football-shirt fan actually connects:
 *   - the same club / nation (another season of the shirt they're looking at)
 *   - the same world: national team ↔ national teams (same continent a bit
 *     more), club ↔ clubs of the same league
 *   - the same era (a 96/97 shirt pairs with 94–98, not with 25/26)
 *   - legendary kits and famous teams, then real sales
 *   - shirt vs jacket: a jacket of the same team is a good add-on, a random
 *     jacket is not
 * and subtracts what doesn't fit (other era, goalkeeper kits, no photo, test
 * products, out of stock). The final list is diversified: at most two picks
 * from one team, so it never shows five shirts of the same club.
 */
import { isOuterwear, isRetro, jerseyYear, type Jersey } from "@/data/catalog";
import {
  clubRank,
  deriveCollection,
  deriveLeague,
  isCountry,
  nationRank,
  regionOf,
} from "./taxonomy";
import { iconicIndex } from "./iconic";

export type Scored = { product: Jersey; score: number; why: string[] };

/** Everything the scorer needs about one product, computed once. */
type Facts = {
  team: string; // lowercase collection, e.g. "france", "ac milan"
  nation: boolean;
  league: string;
  region: string;
  year: number; // season start year, 0 when unknown
  retro: boolean;
  outer: boolean;
  gk: boolean;
  special: boolean;
  fame: number; // 0 = most famous … 999 unknown
  iconic: boolean;
};

function facts(p: Jersey): Facts {
  const collection = p.collection?.trim() || deriveCollection(p.title);
  const nation = isCountry(collection);
  const year = jerseyYear(p);
  return {
    team: collection.toLowerCase().trim(),
    nation,
    league: (p.league?.trim() || deriveLeague(collection)).toLowerCase(),
    region: nation ? regionOf(collection) : "",
    year,
    retro: isRetro(p),
    outer: isOuterwear(p),
    gk: /goal ?keeper|\bgk\b/i.test(p.title),
    special: /\bspecial\b/i.test(p.title),
    fame: nation ? nationRank(collection) : clubRank(collection),
    iconic: year > 0 && !/goal ?keeper|\bgk\b/i.test(p.title) && iconicIndex(collection, year) >= 0,
  };
}

/** Products that should never be recommended (placeholders, sold out). */
function eligible(p: Jersey): boolean {
  if (p.status && p.status !== "active") return false;
  if (typeof p.stock === "number" && p.stock <= 0) return false;
  if (/^(test|teste)\b/i.test(p.title.trim()) || p.priceEur < 5) return false;
  return true;
}

function eraPoints(a: number, b: number): number {
  if (!a || !b) return 0;
  const d = Math.abs(a - b);
  if (d <= 1) return 22;
  if (d <= 3) return 16;
  if (d <= 6) return 9;
  if (d <= 10) return 3;
  return -8;
}

/** Score one candidate against the product being viewed. */
function score(v: Facts, c: Facts, cand: Jersey, sold: number): Scored {
  let s = 0;
  const why: string[] = [];

  const sameTeam = v.team !== "" && v.team === c.team;
  if (sameTeam) {
    s += 40;
    why.push("same team");
  } else if (v.nation && c.nation) {
    s += 20;
    why.push("national team");
    if (v.region && v.region === c.region) s += 6;
  } else if (!v.nation && !c.nation) {
    if (v.league && v.league === c.league) {
      s += 18;
      why.push(`same league`);
    } else {
      s += 4; // club ↔ club, different league
    }
  } else {
    s -= 8; // club ↔ nation: weaker link
  }

  const era = eraPoints(v.year, c.year);
  s += era;
  if (era >= 16) why.push("same era");
  if (v.year && c.year && v.retro !== c.retro) s -= 10; // retro vs modern

  // Shirt ↔ jacket: only a natural add-on when it's the same team.
  if (v.outer !== c.outer) {
    s += sameTeam ? 10 : -18;
    if (sameTeam) why.push("matching jacket");
  } else if (v.outer && c.outer) {
    s += 10;
  }

  if (c.gk && !v.gk) s -= 15;
  if (v.special && c.special) s += 10;
  if (c.iconic) {
    s += 8;
    why.push("iconic kit");
  }
  s += Math.max(0, 8 - c.fame / 3); // famous teams first (unknown → 0)
  s += Math.min(10, 3 * Math.log2(1 + sold)); // real sales, capped
  if (!cand.imageUrl) s -= 20; // a card without a photo sells nothing

  return { product: cand, score: Math.round(s * 10) / 10, why };
}

/**
 * Rank every catalogue product for `viewed`, best first, diversified (at most
 * `perTeam` per team). `sales` maps product id → units sold (optional).
 */
export function rankSimilar(
  viewed: Jersey,
  catalogue: Jersey[],
  opts: { limit?: number; perTeam?: number; sales?: Map<string, number>; exclude?: Set<string> } = {},
): Scored[] {
  const { limit = 12, perTeam = 2, sales, exclude } = opts;
  const v = facts(viewed);
  const ranked = catalogue
    .filter((p) => p.id !== viewed.id && p.slug !== viewed.slug && !exclude?.has(p.id) && eligible(p))
    // Same title = the same shirt listed twice (e.g. a duplicate import).
    .filter((p) => p.title.trim().toLowerCase() !== viewed.title.trim().toLowerCase())
    .map((p) => ({ s: score(v, facts(p), p, sales?.get(p.id) ?? 0), team: facts(p).team }))
    .sort((a, b) => b.s.score - a.s.score);

  const perTeamCount = new Map<string, number>();
  const out: Scored[] = [];
  for (const r of ranked) {
    if (out.length >= limit) break;
    const n = perTeamCount.get(r.team) ?? 0;
    if (n >= perTeam) continue;
    perTeamCount.set(r.team, n + 1);
    out.push(r.s);
  }
  return out;
}

/** One-line description of a product for the AI re-ranker's candidate list. */
export function describeForAi(p: Jersey): string {
  const f = facts(p);
  const kind = f.outer ? "jacket/outerwear" : f.gk ? "goalkeeper shirt" : "shirt";
  return [
    p.title,
    f.nation ? `national team (${f.region || "?"})` : `club (${f.league || "?"})`,
    f.year ? `season ${f.year}` : "season unknown",
    f.retro ? "retro" : "modern",
    kind,
    f.iconic ? "iconic kit" : "",
  ]
    .filter(Boolean)
    .join(" · ");
}
