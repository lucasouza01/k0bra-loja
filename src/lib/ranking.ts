/**
 * "Most famous first" ordering + the team row for listing pages. Pure (no DB):
 * callers pass the products and, optionally, real units sold per product id.
 *
 * Order: legendary kits (src/lib/iconic.ts) → club / nation fame → real sales →
 * most recent; goalkeeper kits last. Then the list is spread so the first
 * shelves show at most two kits per team before any team's third kit — so a
 * page opens with Real Madrid, Barcelona, Man United… not eight Real Madrids.
 */
import { isOuterwear, jerseyYear, toSlug, type Jersey } from "@/data/catalog";
import { clubRank, deriveCollection, isCountry, nationRank } from "./taxonomy";
import { iconicIndex } from "./iconic";

export function teamName(p: Jersey): string {
  return p.collection?.trim() || deriveCollection(p.title);
}

function fameOf(name: string): number {
  return isCountry(name) ? nationRank(name) : clubRank(name);
}

const isGk = (p: Jersey) => /goal ?keeper|\bgk\b/i.test(p.title);

export function famousFirst(products: Jersey[], sales?: Map<string, number>): Jersey[] {
  const sold = (p: Jersey) => sales?.get(p.id) ?? 0;
  const iconic = (p: Jersey) => {
    if (isGk(p)) return 999; // the outfield kit is the legend, not the GK one
    const y = jerseyYear(p);
    const i = y ? iconicIndex(teamName(p), y) : -1;
    return i < 0 ? 999 : i;
  };
  const sorted = [...products].sort(
    (a, b) =>
      iconic(a) - iconic(b) ||
      Number(isGk(a)) - Number(isGk(b)) ||
      Number(isOuterwear(a)) - Number(isOuterwear(b)) || // shirts before jackets
      fameOf(teamName(a)) - fameOf(teamName(b)) ||
      sold(b) - sold(a) ||
      Number(!!b.imageUrl) - Number(!!a.imageUrl) ||
      jerseyYear(b) - jerseyYear(a),
  );
  // Spread: bucket = how many kits of this team came before, in pairs.
  const seen = new Map<string, number>();
  const withBucket = sorted.map((p, idx) => {
    const t = teamName(p).toLowerCase();
    const n = seen.get(t) ?? 0;
    seen.set(t, n + 1);
    return { p, idx, bucket: Math.floor(n / 2) };
  });
  return withBucket.sort((a, b) => a.bucket - b.bucket || a.idx - b.idx).map((x) => x.p);
}

export type TeamChip = { name: string; slug: string; count: number; sample: Jersey };

/** Teams present in `products`, most famous first, each with its best photo. */
export function teamsOf(products: Jersey[]): TeamChip[] {
  const map = new Map<string, TeamChip>();
  for (const p of famousFirst(products)) {
    const name = teamName(p);
    if (!name) continue;
    const slug = toSlug(name);
    const cur = map.get(slug);
    if (cur) {
      cur.count++;
      if (!cur.sample.imageUrl && p.imageUrl) cur.sample = p;
    } else {
      map.set(slug, { name, slug, count: 1, sample: p });
    }
  }
  return [...map.values()].sort((a, b) => fameOf(a.name) - fameOf(b.name) || b.count - a.count);
}
