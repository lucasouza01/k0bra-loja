import "server-only";
import { prisma } from "./prisma";
import { unstable_cache } from "next/cache";
import { TAGS } from "./cache";

/** Units sold per product id, from PAID-like real orders (never DEMO). */
export async function salesByProduct(): Promise<Map<string, number>> {
  try {
    return new Map(await loadSales());
  } catch {
    return new Map();
  }
}

/** Cached as [id, units][] (a Map isn't serialisable for the data cache). */
const loadSales = unstable_cache(
  async (): Promise<[string, number][]> => {
    const rows = await prisma.orderItem.groupBy({
      by: ["productId"],
      where: {
        order: {
          status: { in: ["PAID", "PROCESSING", "SHIPPED", "DELIVERED"] },
          NOT: [{ notes: "DEMO" }, { orderNumber: { startsWith: "DEMO-" } }],
        },
      },
      _sum: { quantity: true },
    });
    return rows.filter((r) => r.productId).map((r) => [r.productId as string, r._sum.quantity ?? 0]);
  },
  ["sales-by-product-v1"],
  { tags: [TAGS.sales], revalidate: 600 },
);
