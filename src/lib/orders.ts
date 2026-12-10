import "server-only";
import { REAL_ORDER_WHERE, UNPAID_WHERE } from "./order-state";
import { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { ensureSchema } from "./db-bootstrap";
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
  /** Optional phone number for the carrier. */
  phone?: string | null;
  deliveryMethod: string;
  /** Storefront language at checkout — used for the customer's order emails. */
  locale?: string;
  /** Promo code applied (already re-validated server-side by the caller). */
  discountCode?: string | null;
  /** Amount discounted in euros (authoritative, computed server-side). */
  discountEur?: number;
  /** Shipping charged in euros (authoritative, computed server-side). */
  shippingEur?: number;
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
  await ensureSchema();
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
          phone: input.phone?.trim().slice(0, 40) || null,
          deliveryMethod: input.deliveryMethod,
          locale: input.locale || "en",
          subtotalEur: subtotal,
          shippingEur: Math.max(0, Math.round(input.shippingEur ?? 0)),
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

/**
 * Orders for the admin. "orders" (default) = real orders only (paid at some
 * point); "unpaid" = unpaid checkouts (never counted as orders); "all" = both.
 */
export async function listOrders(view: "orders" | "unpaid" | "all" = "orders") {
  await ensureSchema();
  const where = view === "orders" ? REAL_ORDER_WHERE : view === "unpaid" ? UNPAID_WHERE : {};
  return prisma.order.findMany({ where, orderBy: { createdAt: "desc" }, include: { items: true } });
}

/** How many unpaid checkouts there are (open = still PENDING). */
export async function countUnpaid(): Promise<number> {
  await ensureSchema();
  return prisma.order.count({ where: { status: "PENDING" } });
}

export async function getOrder(id: string) {
  await ensureSchema();
  return prisma.order.findUnique({ where: { id }, include: { items: true } });
}

export async function getOrderByNumber(orderNumber: string) {
  await ensureSchema();
  return prisma.order.findUnique({ where: { orderNumber }, include: { items: true } });
}

export async function updateOrderMeta(
  id: string,
  meta: { trackingCode?: string | null; carrier?: string | null; notes?: string | null },
) {
  await ensureSchema();
  return prisma.order.update({
    where: { id },
    data: {
      trackingCode: meta.trackingCode ?? null,
      carrier: meta.carrier ?? null,
      notes: meta.notes ?? null,
    },
  });
}

/**
 * Edit the customer / shipping details on an order (admin order detail page).
 * Blank values are rejected per field so a required field is never wiped to an
 * empty string; the email is lightly normalised (trimmed + lowercased).
 */
export async function updateOrderCustomer(
  id: string,
  input: {
    firstName: string;
    lastName: string;
    email: string;
    address: string;
    postal: string;
    city: string;
    country: string;
  },
) {
  await ensureSchema();
  return prisma.order.update({
    where: { id },
    data: {
      firstName: input.firstName.trim(),
      lastName: input.lastName.trim(),
      email: input.email.trim().toLowerCase(),
      address: input.address.trim(),
      postal: input.postal.trim(),
      city: input.city.trim(),
      country: input.country.trim(),
    },
  });
}

/** Attach a Revolut order id to one of our orders (by our order number). */
export async function setOrderRevolutId(orderNumber: string, revolutOrderId: string) {
  await ensureSchema();
  return prisma.order.update({ where: { orderNumber }, data: { revolutOrderId } });
}

export async function countOrders() {
  await ensureSchema();
  return prisma.order.count();
}

export async function listShippedOrders(limit = 6) {
  await ensureSchema();
  return prisma.order.findMany({ where: { status: "SHIPPED" }, orderBy: { createdAt: "desc" }, take: limit, include: { items: true } });
}
