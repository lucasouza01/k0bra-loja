import type { MetadataRoute } from "next";
import { getActiveProducts } from "@/lib/products";

export const dynamic = "force-dynamic";

const SITE_URL = (process.env.SITE_URL || process.env.NEXT_PUBLIC_SITE_URL || "https://k0bra.store").replace(/\/$/, "");

const STATIC_PATHS = [
  "",
  "/jerseys",
  "/new-arrivals",
  "/clubs",
  "/national-teams",
  "/retro",
  "/collections",
  "/about",
  "/contact",
  "/faq",
  "/size-guide",
  "/shipping",
  "/returns",
  "/privacy",
  "/cookies",
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const entries: MetadataRoute.Sitemap = STATIC_PATHS.map((p) => ({
    url: `${SITE_URL}${p || "/"}`,
    lastModified: now,
    changeFrequency: "weekly",
    priority: p === "" ? 1 : 0.6,
  }));

  try {
    const products = await getActiveProducts();
    for (const pr of products) {
      entries.push({
        url: `${SITE_URL}/product/${pr.slug}`,
        lastModified: now,
        changeFrequency: "weekly",
        priority: 0.7,
      });
    }
  } catch {
    /* DB unavailable — still return the static pages */
  }

  return entries;
}
