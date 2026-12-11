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
  // Compute every sort key ONCE per product (not inside the comparator).
  const keyed = products.map((p, idx) => {
    const team = teamName(p);
    const y = jerseyYear(p);
    const gk = isGk(p);
    const ic = gk || !y ? -1 : iconicIndex(team, y); // the outfield kit is the legend
    return {
      p,
      idx,
      team: team.toLowerCase(),
      iconic: ic < 0 ? 999 : ic,
      gk: Number(gk),
      outer: Number(isOuterwear(p)), // shirts before jackets
      fame: fameOf(team),
      sold: sales?.get(p.id) ?? 0,
      photo: Number(!!p.imageUrl),
      year: y,
    };
  });
  keyed.sort(
    (a, b) =>
      a.iconic - b.iconic ||
      a.gk - b.gk ||
      a.outer - b.outer ||
      a.fame - b.fame ||
      b.sold - a.sold ||
      b.photo - a.photo ||
      b.year - a.year ||
      a.idx - b.idx,
  );
  // Spread: bucket = how many kits of this team came before, in pairs.
  const seen = new Map<string, number>();
  const withBucket = keyed.map((k, order) => {
    const n = seen.get(k.team) ?? 0;
    seen.set(k.team, n + 1);
    return { p: k.p, order, bucket: Math.floor(n / 2) };
  });
  // Shirts still shown as the generated graphic (no real photo) go last, so a
  // listing never opens on one; order among each group is kept.
  const ranked = withBucket.sort((a, b) => a.bucket - b.bucket || a.order - b.order).map((x) => x.p);
  return [...ranked.filter((p) => !!p.imageUrl), ...ranked.filter((p) => !p.imageUrl)];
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
