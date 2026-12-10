import type { Metadata } from "next";
import { routing } from "@/i18n/routing";

/**
 * Canonical origin for SEO (canonical links, hreflang, sitemap, robots,
 * JSON-LD). The live site answers on www — the bare domain 308-redirects there —
 * so a SITE_URL without www is promoted to it. Override with CANONICAL_URL.
 */
export const SITE_ORIGIN = (
  process.env.CANONICAL_URL ||
  (process.env.SITE_URL || process.env.NEXT_PUBLIC_SITE_URL || "https://www.k0bra.store").replace(
    /^https:\/\/k0bra\.store/,
    "https://www.k0bra.store",
  )
).replace(/\/$/, "");

/** Path of a page in a locale ("en" is unprefixed). `path` starts with "/" or is "". */
export function localePath(locale: string, path: string): string {
  const p = path === "/" ? "" : path;
  if (locale === routing.defaultLocale) return p || "/";
  return `/${locale}${p}`;
}

/** Canonical + hreflang alternates for a page that exists in every locale. */
export function alternatesFor(locale: string, path: string): Metadata["alternates"] {
  const languages: Record<string, string> = {};
  for (const l of routing.locales) languages[l] = localePath(l, path);
  languages["x-default"] = localePath(routing.defaultLocale, path);
  return { canonical: localePath(locale, path), languages };
}

/** Trim text to a meta description (≤ 160 chars, on a word boundary). */
export function metaDescription(text: string, max = 160): string {
  const s = text.replace(/\s+/g, " ").trim();
  if (s.length <= max) return s;
  const cut = s.slice(0, max - 1);
  return `${cut.slice(0, cut.lastIndexOf(" ") > 80 ? cut.lastIndexOf(" ") : cut.length)}…`;
}
