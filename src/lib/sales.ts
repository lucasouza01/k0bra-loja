import "server-only";
import { prisma } from "./prisma";

/** Units sold per product id, from PAID-like real orders (never DEMO). */
export async function salesByProduct(): Promise<Map<string, number>> {
  try {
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
    const map = new Map<string, number>();
    for (const r of rows) if (r.productId) map.set(r.productId, r._sum.quantity ?? 0);
    return map;
  } catch {
    return new Map();
  }
}
