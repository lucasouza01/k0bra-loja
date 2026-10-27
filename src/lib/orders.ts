import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import type { Colorway } from "@/data/catalog";

export type NewOrderItem = {
  productId?: string | null;
  team: string;
  kit: string;
  season: string;
  size: string;
  patch: string;
  quantity: number;
  priceEur: number;
  nameOnShirt?: string | null;
  numberOnShirt?: string | null;
  colorway: Colorway;
};

export type NewOrderInput = {
  userId?: string | null;
  email: string;
  firstName: string;
  lastName: string;
  address: string;
  city: string;
  postal: string;
  country: string;
  deliveryMethod: string;
  /** Promo code applied (already re-validated server-side by the caller). */
  discountCode?: string | null;
  /** Amount discounted in euros (authoritative, computed server-side). */
  discountEur?: number;
  items: NewOrderItem[];
};

function genOrderNumber() {
  return "K0-" + Math.floor(100000 + Math.random() * 899999).toString();
}

/**
 * Create an order from a checkout submission. No payment is processed — orders
 * are recorded as PENDING / unpaid so they can be managed in the dashboard.
 */
export async function createOrder(input: NewOrderInput): Promise<{ orderNumber: string }> {
  const subtotal = input.items.reduce((s, i) => s + i.priceEur * i.quantity, 0);
  // Discount is clamped to the subtotal so the recorded total can never be
  // negative, even if the caller passed an out-of-range amount.
  const discountEur = Math.max(0, Math.min(Math.round(input.discountEur ?? 0), subtotal));
  const discountCode = discountEur > 0 ? input.discountCode ?? null : null;

  for (let attempt = 0; attempt < 5; attempt++) {
    const orderNumber = genOrderNumber();
    try {
      const order = await prisma.order.create({
        data: {
          orderNumber,
          userId: input.userId ?? null,
          discountCode,
          discountEur,
          email: input.email,
          firstName: input.firstName,
          lastName: input.lastName,
          address: input.address,
          city: input.city,
          postal: input.postal,
          country: input.country,
          deliveryMethod: input.deliveryMethod,
          subtotalEur: subtotal,
          items: {
            create: input.items.map((i) => ({
              productId: i.productId ?? null,
              team: i.team,
              kit: i.kit,
              season: i.season,
              size: i.size,
              patch: i.patch,
              quantity: i.quantity,
              priceEur: i.priceEur,
              nameOnShirt: i.nameOnShirt ?? null,
              numberOnShirt: i.numberOnShirt ?? null,
              colorway: i.colorway as unknown as Prisma.InputJsonValue,
            })),
          },
        },
      });
      return { orderNumber: order.orderNumber };
    } catch (e) {
      // Retry only on unique-constraint collisions of orderNumber.
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") continue;
      throw e;
    }
  }
  throw new Error("Could not generate a unique order number");
}

export async function listOrders() {
  return prisma.order.findMany({ orderBy: { createdAt: "desc" }, include: { items: true } });
}

export async function getOrder(id: string) {
  return prisma.order.findUnique({ where: { id }, include: { items: true } });
}

export async function getOrderByNumber(orderNumber: string) {
  return prisma.order.findUnique({ where: { orderNumber }, include: { items: true } });
}

export async function setOrderStatus(id: string, status: string) {
  return prisma.order.update({ where: { id }, data: { status } });
}

export async function updateOrderMeta(
  id: string,
  meta: { trackingCode?: string | null; carrier?: string | null; notes?: string | null },
) {
  return prisma.order.update({
    where: { id },
    data: {
      trackingCode: meta.trackingCode ?? null,
      carrier: meta.carrier ?? null,
      notes: meta.notes ?? null,
    },
  });
}

/** Attach a Revolut order id to one of our orders (by our order number). */
export async function setOrderRevolutId(orderNumber: string, revolutOrderId: string) {
  return prisma.order.update({ where: { orderNumber }, data: { revolutOrderId } });
}

/**
 * Mark the order with this Revolut order id as PAID — only from PENDING, so a
 * replayed webhook can't move a shipped/cancelled order. Returns the updated
 * count (0 when no matching pending order).
 */
export async function markOrderPaidByRevolutId(revolutOrderId: string): Promise<number> {
  const res = await prisma.order.updateMany({
    where: { revolutOrderId, status: "PENDING" },
    data: { status: "PAID" },
  });
  return res.count;
}

export async function countOrders() {
  return prisma.order.count();
}

export async function listShippedOrders(limit = 6) {
  return prisma.order.findMany({ where: { status: "SHIPPED" }, orderBy: { createdAt: "desc" }, take: limit, include: { items: true } });
}
