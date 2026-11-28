import type { Prisma } from "@prisma/client";

/**
 * Paid vs unpaid. An order only counts as an ORDER once money came in (or it
 * was refunded / cancelled after being paid). A checkout that never got paid —
 * PENDING, or CANCELLED without ever being paid — is an "unpaid checkout": it is
 * kept apart (Admin → Orders → Unpaid), never counted as an order, and gets the
 * payment-reminder emails.
 */
export const PAID_STATUSES = ["PAID", "PROCESSING", "SHIPPED", "DELIVERED"] as const;

export function isUnpaid(o: { status: string; paidAt?: Date | null }): boolean {
  return o.status === "PENDING" || (o.status === "CANCELLED" && !o.paidAt);
}

/** Prisma filter: real orders (paid at some point). */
export const REAL_ORDER_WHERE: Prisma.OrderWhereInput = {
  NOT: [{ status: "PENDING" }, { status: "CANCELLED", paidAt: null }],
};

/** Prisma filter: unpaid checkouts. */
export const UNPAID_WHERE: Prisma.OrderWhereInput = {
  OR: [{ status: "PENDING" }, { status: "CANCELLED", paidAt: null }],
};
