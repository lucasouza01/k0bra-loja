import "server-only";
import { prisma } from "@/lib/prisma";
import { bust, TAGS } from "@/lib/cache";

/**
 * One-off (Dec 2026 audit, approved by the owner): fix misspelled product
 * names. Runs once (claimed by a Setting) and only touches a product whose
 * title is still exactly the old one, so later admin edits are never undone.
 * Slugs stay the same, so no link breaks.
 */
const FIX_KEY = "catalog.titlefix.2026-12-10";

const TITLE_FIXES: [slug: string, from: string, to: string][] = [
  ["athetic-bilbao-01-03", "Athetic Bilbao 01/03", "Athletic Bilbao 01/03"],
  ["athetic-bilbao-86-87", "Athetic Bilbao 86/87", "Athletic Bilbao 86/87"],
  ["athetic-bilbao-95-97", "Athetic Bilbao 95/97", "Athletic Bilbao 95/97"],
  ["athetic-bilbao-97-98", "Athetic Bilbao 97/98", "Athletic Bilbao 97/98"],
  ["hamburgo-83-84", "Hamburgo 83/84", "Hamburg 83/84"],
  ["hamburgo-84-85", "Hamburgo 84/85", "Hamburg 84/85"],
  ["real-madrid-03-04", "Real Madrid  03/04", "Real Madrid 03/04"],
  ["rome-25-26", "Rome 25/26", "Roma 25/26"],
  ["valladolid-91-92", "Valladolid  91/92", "Valladolid 91/92"],
  ["villareal-25-26", "Villareal 25/26", "Villarreal 25/26"],
  ["wolfsburgo-25-26", "Wolfsburgo 25/26", "Wolfsburg 25/26"],
];

/** Team / collection names carry the same typos. */
const NAME_FIXES: [RegExp, string][] = [
  [/\bAthetic\b/g, "Athletic"],
  [/\bHamburgo\b/g, "Hamburg"],
  [/^Rome$/g, "Roma"],
  [/\bVillareal\b/g, "Villarreal"],
  [/\bWolfsburgo\b/g, "Wolfsburg"],
];
const fixName = (s: string) => NAME_FIXES.reduce((acc, [re, to]) => acc.replace(re, to), s).replace(/\s{2,}/g, " ").trim();

let done = false;

export async function fixCatalogTitlesOnce(): Promise<void> {
  if (done) return;
  const claimed = await prisma.setting.createMany({ data: [{ key: FIX_KEY, value: new Date().toISOString() }], skipDuplicates: true });
  done = true;
  if (!claimed.count) return;
  let changed = 0;
  for (const [slug, from, to] of TITLE_FIXES) {
    const p = await prisma.product.findUnique({ where: { slug }, select: { id: true, title: true, team: true, collection: true } });
    if (!p || p.title !== from) continue;
    await prisma.product.update({
      where: { id: p.id },
      data: {
        title: to,
        team: fixName(p.team),
        ...(p.collection ? { collection: fixName(p.collection) } : {}),
      },
    });
    changed++;
  }
  if (changed) bust(TAGS.products);
}
