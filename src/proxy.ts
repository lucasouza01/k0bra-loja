import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";

/**
 * Next.js 16 renamed the `middleware` file convention to `proxy`. next-intl's
 * middleware still returns a standard handler, which we export as the default
 * proxy function. Locale auto-detection is disabled in the routing config, so
 * every visitor lands on English by default; it still handles redirects/rewrites
 * for the locale prefix when a visitor switches language.
 */
export default createMiddleware(routing);

export const config = {
  // Match every path except Next internals, API routes and files with an
  // extension (e.g. images, fonts, robots.txt).
  matcher: ["/((?!api|_next|_vercel|.*\\..*).*)"],
};
