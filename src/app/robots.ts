import type { MetadataRoute } from "next";
import { SITE_ORIGIN } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      // Scrapers / AI crawlers: every page is a server render (Vercel free plan).
      {
        userAgent: ["Bytespider", "AhrefsBot", "SemrushBot", "MJ12bot", "DotBot", "PetalBot", "DataForSeoBot", "BLEXBot", "GPTBot", "CCBot", "ClaudeBot", "Amazonbot", "meta-externalagent", "PerplexityBot"],
        disallow: "/",
      },
      { userAgent: "*", allow: "/", disallow: ["/admin", "/api/", "/account", "/checkout", "/partner", "/pt/partner", "/es/partner", "/fr/partner", "/review", "/pt/review", "/es/review", "/fr/review"] },
    ],
    sitemap: `${SITE_ORIGIN}/sitemap.xml`,
    host: SITE_ORIGIN,
  };
}
