import "server-only";
import { revalidateTag } from "next/cache";

/**
 * Cross-request data cache tags. Storefront reads (catalogue, settings,
 * categories) are cached with `unstable_cache` under these tags so a page view
 * doesn't re-read 400+ products from the database every time; every write in
 * the admin (or a stock change from an order) calls `bust()` so the next
 * request sees fresh data at once. Each cache also has a short revalidate
 * window as a safety net.
 */
export const TAGS = {
  products: "products",
  settings: "settings",
  categories: "categories",
  sales: "sales",
  discounts: "discounts",
} as const;

export function bust(...tags: string[]): void {
  for (const tag of tags) {
    try {
      // expire: 0 → the very next request reads fresh data (not stale-while-revalidate).
      revalidateTag(tag, { expire: 0 });
    } catch {
      /* called outside a request/action context (e.g. a script) — nothing cached there */
    }
  }
}
