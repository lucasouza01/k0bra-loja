import "server-only";
import { getActiveProducts } from "./products";
import { RECENT_ORDERS, type RecentOrder } from "@/data/recent-orders";
import type { Jersey } from "@/data/catalog";

/** Normalise a product name for matching: lowercase, strip accents, collapse spaces. */
function norm(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export type RecentItem = { name: string; product: Jersey | null };
export type RecentOrderView = Omit<RecentOrder, "items"> & { items: RecentItem[]; matched: number };

/**
 * Recent orders with each item matched (by normalised name) to a live catalogue
 * product, so matched items can be added to the cart. Cancelled orders are left
 * out of the public showcase. Unmatched names keep showing (no buy button) —
 * nothing is invented.
 */
export async function getRecentOrders(limit = 24): Promise<RecentOrderView[]> {
  const products = await getActiveProducts();
  const byName = new Map<string, Jersey>();
  for (const p of products) {
    const key = norm(p.title);
    if (!byName.has(key)) byName.set(key, p);
    // also index by "team" in case titles differ
    const tkey = norm(p.team);
    if (!byName.has(tkey)) byName.set(tkey, p);
  }

  return RECENT_ORDERS.filter((o) => o.status !== "cancelled")
    .slice(0, limit)
    .map((o) => {
      const items: RecentItem[] = o.items.map((name) => ({ name, product: byName.get(norm(name)) ?? null }));
      return { ...o, items, matched: items.filter((i) => i.product).length };
    });
}
