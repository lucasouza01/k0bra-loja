import createMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";
import { routing } from "./i18n/routing";

/**
 * Next.js middleware (edge runtime). Next 16 renamed the convention to `proxy`
 * (Node.js runtime), but OpenNext Cloudflare only supports edge middleware
 * officially, so the entry lives here as `middleware.ts` while the handler is
 * still the next-intl middleware. Locale auto-detection is disabled in the
 * routing config, so every visitor lands on English by default; it still
 * handles redirects/rewrites for the locale prefix when a visitor switches
 * language.
 */
const intl = createMiddleware(routing);

/**
 * Scrapers that crawl every (dynamic) page and ignore or abuse robots.txt —
 * each page they load is a server render (Vercel free plan, Dec 2026). They
 * get a tiny 403 here, before any rendering. Google, Bing, social previews
 * (Facebook, WhatsApp, TikTok, Pinterest…) are NOT on this list.
 */
const BAD_BOTS =
  /Bytespider|AhrefsBot|SemrushBot|MJ12bot|DotBot|PetalBot|DataForSeoBot|BLEXBot|serpstatbot|Barkrowler|MegaIndex|SeekportBot|GPTBot|CCBot|ClaudeBot|anthropic-ai|Amazonbot|meta-externalagent|ImagesiftBot|Timpibot|omgili|Diffbot|PerplexityBot|YouBot|ISSCyberRiskCrawler|python-requests|Go-http-client|Scrapy/i;

export default function middleware(req: NextRequest) {
  if (BAD_BOTS.test(req.headers.get("user-agent") ?? "")) {
    return new NextResponse(null, { status: 403 });
  }
  return intl(req);
}

export const config = {
  // Match every path except Next internals, API routes and files with an
  // extension (e.g. images, fonts, robots.txt).
  matcher: ["/((?!api|_next|_vercel|.*\\..*).*)"],
};
