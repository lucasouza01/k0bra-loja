import type { MetadataRoute } from "next";
import { getActiveProducts } from "@/lib/products";
import { listClubLeagues, listCollections } from "@/lib/collections";
import { routing } from "@/i18n/routing";
import { SITE_ORIGIN, localePath } from "@/lib/seo";

export const dynamic = "force-dynamic";

/** Pages that exist in every locale (paths without the locale prefix). */
const STATIC_PATHS = [
  "",
  "/retro",
  "/nations",
  "/clubs",
  "/specials",
  "/windbreakers",
  "/jerseys",
  "/national-teams",
  "/collections",
  "/about",
  "/contact",
  "/faq",
  "/size-guide",
  "/shipping",
  "/returns",
  "/terms",
  "/privacy",
  "/cookies",
];

/** One entry per page in the default locale, with every locale as an hreflang alternate. */
function entry(path: string, priority: number, now: Date): MetadataRoute.Sitemap[number] {
  const languages: Record<string, string> = {};
  for (const l of routing.locales) languages[l] = `${SITE_ORIGIN}${localePath(l, path)}`;
  return {
    url: `${SITE_ORIGIN}${localePath(routing.defaultLocale, path)}`,
    lastModified: now,
    changeFrequency: "weekly",
    priority,
    alternates: { languages },
  };
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const entries: MetadataRoute.Sitemap = STATIC_PATHS.map((p) => entry(p, p === "" ? 1 : 0.6, now));

  try {
    const [products, teams, leagues] = await Promise.all([getActiveProducts(), listCollections(), listClubLeagues()]);
    for (const t of teams) entries.push(entry(`/collection/${t.slug}`, 0.6, now));
    for (const l of leagues) entries.push(entry(`/league/${l.slug}`, 0.5, now));
    for (const pr of products) entries.push(entry(`/product/${pr.slug}`, 0.7, now));
  } catch {
    /* DB unavailable — still return the static pages */
  }

  return entries;
}
