import "server-only";
import { prisma } from "@/lib/prisma";
import { bust, TAGS } from "@/lib/cache";
import { createProduct, getAllProducts } from "@/lib/products";
import { effectivePrice, inCategory, isOuterwear, isRetro, jerseyYear, type Colorway, type Jersey } from "@/data/catalog";
import { iconicIndex } from "@/lib/iconic";
import { teamName } from "@/lib/ranking";
import { IMPORT_DEC_2026 } from "@/data/import-2026-12";
import { setSettings } from "@/lib/settings";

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

// ---------------------------------------------------------------------------
// One-offs requested by the owner on 12 Dec 2026 ("importa tu diretamente na
// loja" + full-price tiers). Both are claimed by a Setting, so each runs once.

const IMPORT_KEY = "catalog.import.2026-12-12";
const PRICES_KEY = "catalog.prices.2026-12-12";
/** Old {id: [priceEur, salePriceEur]} of every product the price pass changed — to undo it. */
const PRICES_BACKUP_KEY = "catalog.prices.backup.2026-12-12";
const PRICES_RESULT_KEY = "catalog.prices.result.2026-12-12";

/** The price customers pay stays €45; only the (hidden) full price changes. */
const REAL_PRICE = 45;
export const FULL_PRICE = { standard: 85, hypedRetro: 120, special: 79 } as const;

/** Which full price a shirt gets: specials €79, iconic retro shirts €120, the rest €85. */
export function fullPriceTier(p: Jersey): keyof typeof FULL_PRICE {
  if (inCategory(p, "specials") || /\bspecial\b/i.test(p.title)) return "special";
  const year = jerseyYear(p);
  const gk = /goal ?keeper|\bgk\b/i.test(p.title);
  if (!gk && !isOuterwear(p) && isRetro(p) && year > 0 && iconicIndex(teamName(p), year) >= 0) return "hypedRetro";
  return "standard";
}

let importDone = false;
let pricesDone = false;

/** Adds the 16 shirts of `IMPORT_DEC_2026` (an existing slug is left alone). */
export async function importDec2026Once(): Promise<void> {
  if (importDone) return;
  const claimed = await prisma.setting.createMany({ data: [{ key: IMPORT_KEY, value: new Date().toISOString() }], skipDuplicates: true });
  importDone = true;
  if (!claimed.count) return;
  for (const it of IMPORT_DEC_2026) {
    const exists = await prisma.product.findUnique({ where: { slug: it.slug }, select: { id: true } });
    if (exists) continue;
    try {
      await createProduct({
        slug: it.slug,
        title: it.title,
        team: it.title,
        description: "",
        category: it.category,
        kit: "home",
        season: it.season,
        priceEur: it.priceEur,
        salePriceEur: REAL_PRICE,
        status: "active",
        collection: it.collection,
        league: it.league,
        imageUrl: it.images[0] ?? null,
        images: it.images,
        stock: 25,
        stockBySize: { S: 5, M: 5, L: 5, XL: 5, "2XL": 5 },
        isNew: true,
        sizes: ["S", "M", "L", "XL", "2XL"],
        colorway: it.colorway as Colorway,
      });
    } catch {
      /* one bad row never blocks the rest */
    }
  }
}

/**
 * Full prices: every shirt that sells at €45 keeps €45 as its price and gets
 * a full price of €85 / €120 (iconic retro) / €79 (specials). The full price
 * is only shown when Admin → Storefront → "Preços riscados / SALE" is on (off).
 * Shirts at any other price are left alone. The old values are kept in
 * PRICES_BACKUP_KEY so the change can be undone.
 */
export async function applyFullPricesOnce(): Promise<void> {
  if (pricesDone) return;
  const claimed = await prisma.setting.createMany({ data: [{ key: PRICES_KEY, value: new Date().toISOString() }], skipDuplicates: true });
  pricesDone = true;
  if (!claimed.count) return;
  const all = await getAllProducts();
  const backup: Record<string, [number, number | null]> = {};
  const count = { standard: 0, hypedRetro: 0, special: 0, skipped: 0 };
  for (const p of all) {
    if (effectivePrice(p) !== REAL_PRICE) {
      count.skipped++;
      continue;
    }
    const tier = fullPriceTier(p);
    const full = FULL_PRICE[tier];
    count[tier]++;
    if (p.priceEur === full && p.salePriceEur === REAL_PRICE) continue;
    backup[p.id] = [p.priceEur, p.salePriceEur ?? null];
    await prisma.product.update({ where: { id: p.id }, data: { priceEur: full, salePriceEur: REAL_PRICE } });
  }
  await prisma.setting.createMany({
    data: [
      { key: PRICES_BACKUP_KEY, value: JSON.stringify(backup) },
      { key: PRICES_RESULT_KEY, value: JSON.stringify(count) },
    ],
    skipDuplicates: true,
  });
  bust(TAGS.products);
}

/** Store-layout hook: import first, then the full prices (so the new shirts get theirs too). */
export async function catalogDec2026Once(): Promise<void> {
  await importDec2026Once();
  await applyFullPricesOnce();
  await showSaleMarksOnce();
}

// Owner, 12 Dec 2026: "quero que apareça o preço riscado e diga qual o desconto %".
// Turns the SALE marks on once (Admin → Storefront can turn them off again).
const SALE_MARKS_KEY = "catalog.salemarks.2026-12-12";
let saleMarksDone = false;

export async function showSaleMarksOnce(): Promise<void> {
  if (saleMarksDone) return;
  const claimed = await prisma.setting.createMany({ data: [{ key: SALE_MARKS_KEY, value: new Date().toISOString() }], skipDuplicates: true });
  saleMarksDone = true;
  if (!claimed.count) return;
  await setSettings({ showSaleMarks: "on" });
}
