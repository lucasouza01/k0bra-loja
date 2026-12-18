import "server-only";
import type { Jersey } from "@/data/catalog";
import { getProductsForListing } from "./products";
import { getSettings } from "./settings";
import { salesByProduct } from "./sales";
import { famousFirst } from "./ranking";

/**
 * Covers of the home "Shop by collection" cards.
 *
 * Each card's cover is, by default, the most famous shirt of that collection —
 * the same `famousFirst` order the listing page opens with (iconic kits → team
 * fame → real sales), photographed products only, and never the same shirt as
 * an earlier card. The owner can override it in Admin → Storefront → "Capas das
 * coleções" with the Setting `cover.<key>`:
 *   absent / ""      → automatic (most famous)
 *   "p:<slug>"       → that product's main photo
 *   "img:<url>"      → an uploaded / pasted image
 * (The old `catImg*` settings are no longer read; the admin offers them as the
 * starting value of "Outra foto".)
 */
export type CoverKey = "retro" | "nations" | "specials" | "windbreakers";

export const COVER_COLLECTIONS: { key: CoverKey; href: string; label: string; legacy: string; fallback?: string }[] = [
  { key: "retro", href: "/retro", label: "Retro", legacy: "catImgRetro" },
  { key: "nations", href: "/nations", label: "Seleções", legacy: "catImgNational", fallback: "/browse/nations.webp" },
  { key: "specials", href: "/specials", label: "Especiais", legacy: "catImgSpecials" },
  { key: "windbreakers", href: "/windbreakers", label: "Corta-ventos", legacy: "catImgWindbreakers" },
];

export const coverSettingKey = (k: CoverKey) => `cover.${k}`;

export type CoverChoice = { mode: "auto" } | { mode: "product"; slug: string } | { mode: "image"; url: string };

export function parseCover(v: string | undefined | null): CoverChoice {
  const s = (v ?? "").trim();
  if (s.startsWith("p:") && s.length > 2) return { mode: "product", slug: s.slice(2) };
  if (s.startsWith("img:") && s.length > 4) return { mode: "image", url: s.slice(4) };
  return { mode: "auto" };
}

/** Each collection's photographed products, most famous first. */
export async function rankedCollections(): Promise<Record<CoverKey, Jersey[]>> {
  const sales = await salesByProduct();
  const lists = await Promise.all(
    COVER_COLLECTIONS.map(async (c) => famousFirst(await getProductsForListing(c.href.slice(1)), sales).filter((p) => p.imageUrl)),
  );
  return Object.fromEntries(COVER_COLLECTIONS.map((c, i) => [c.key, lists[i]])) as Record<CoverKey, Jersey[]>;
}

export type ResolvedCover = {
  key: CoverKey;
  href: string;
  image: string | null;
  /** The product shown, when the cover is a product photo. */
  product: Jersey | null;
  choice: CoverChoice;
  /** What "Automático" would show (for the admin preview). */
  auto: Jersey | null;
};

/** The cover of every card, in order. Automatic picks skip shirts already used by an earlier card. */
export async function getCollectionCovers(): Promise<ResolvedCover[]> {
  const [settings, ranked] = await Promise.all([getSettings(), rankedCollections()]);
  const used = new Set<string>();
  // Manual product picks are reserved first, so an automatic card never repeats them.
  for (const c of COVER_COLLECTIONS) {
    const ch = parseCover(settings[coverSettingKey(c.key)]);
    if (ch.mode === "product") used.add(ch.slug);
  }
  return COVER_COLLECTIONS.map((c) => {
    const choice = parseCover(settings[coverSettingKey(c.key)]);
    const list = ranked[c.key];
    const auto = list.find((p) => !used.has(p.slug)) ?? list[0] ?? null;
    if (choice.mode === "image") return { key: c.key, href: c.href, image: choice.url, product: null, choice, auto };
    if (choice.mode === "product") {
      const p = list.find((x) => x.slug === choice.slug);
      // A picked shirt that left the collection (archived, photo removed…) falls back to automatic.
      if (p) return { key: c.key, href: c.href, image: p.imageUrl ?? null, product: p, choice, auto };
    }
    if (auto) used.add(auto.slug);
    return { key: c.key, href: c.href, image: auto?.imageUrl ?? c.fallback ?? null, product: auto, choice, auto };
  });
}
