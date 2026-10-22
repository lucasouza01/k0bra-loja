import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";

/**
 * Next.js 16 renamed the `middleware` file convention to `proxy`. next-intl's
 * middleware still returns a standard handler, which we export as the default
 * proxy function. It handles locale detection (via the `Accept-Language`
 * header) and redirects/rewrites for the locale prefix.
 */
export default createMiddleware(routing);

export const config = {
  // Match every path except Next internals, API routes and files with an
  // extension (e.g. images, fonts, robots.txt).
  matcher: ["/((?!api|_next|_vercel|.*\\..*).*)"],
};
