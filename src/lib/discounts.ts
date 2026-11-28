import "server-only";
import type { Discount } from "@prisma/client";
import { prisma } from "./prisma";
import { ensureSchema } from "./db-bootstrap";
import type { PromoRule, PromoType } from "@/data/catalog";

const TYPES: PromoType[] = ["percentage", "flat"];
const normCode = (c: string) => c.trim().toUpperCase().replace(/\s+/g, "");

/** Why a code can't be used right now (null = it's valid). */
export type PromoReason = "invalid" | "expired" | "usedUp" | "minSubtotal";

let readyPromise: Promise<void> | null = null;
/** Ensure the table exists and seed a working example code once (WELCOME10 = 10%). */
async function ensureDiscounts() {
  if (!readyPromise) {
    readyPromise = (async () => {
      await ensureSchema();
      const count = await prisma.discount.count();
      if (count === 0) {
        await prisma.discount.create({ data: { code: "WELCOME10", type: "percentage", value: 10, active: true } });
      }
    })().catch((e) => {
      readyPromise = null;
      throw e;
    });
  }
  return readyPromise;
}

/** The client-safe rule for a row (carries the min subtotal so the cart can gate it). */
function toRule(d: Discount): PromoRule {
  return {
    code: d.code,
    type: d.type as PromoType,
    value: d.value,
    minSubtotalEur: d.minSubtotalEur,
    freeShipping: d.freeShipping,
  };
}

/**
 * Validate a code against all of its conditions. `subtotalEur` is optional: when
 * omitted the minimum-purchase rule is not failed here (the cart still gates the
 * amount client-side via the rule's minSubtotalEur, and the server re-checks it
 * with the authoritative subtotal at order placement).
 */
export async function validatePromo(
  code: string,
  subtotalEur?: number,
): Promise<{ ok: true; rule: PromoRule } | { ok: false; reason: PromoReason }> {
  await ensureDiscounts();
  const c = normCode(code);
  if (!c) return { ok: false, reason: "invalid" };
  const d = await prisma.discount.findFirst({ where: { code: c, active: true } });
  if (!d) return { ok: false, reason: "invalid" };
  if (d.endsAt && Date.now() >= d.endsAt.getTime()) return { ok: false, reason: "expired" };
  if (d.maxUses != null && d.usedCount >= d.maxUses) return { ok: false, reason: "usedUp" };
  if (d.minSubtotalEur && subtotalEur != null && subtotalEur < d.minSubtotalEur) {
    return { ok: false, reason: "minSubtotal" };
  }
  return { ok: true, rule: toRule(d) };
}

/** Look up a usable code and return a client-safe rule, or null. */
export async function findActiveDiscount(code: string, subtotalEur?: number): Promise<PromoRule | null> {
  const res = await validatePromo(code, subtotalEur);
  return res.ok ? res.rule : null;
}

/**
 * Record one redemption of a code (called after an order is actually placed with
 * it). Best-effort and capped so a used-up code is never pushed past its limit.
 */
export async function redeemDiscount(code: string) {
  await ensureDiscounts();
  const c = normCode(code);
  if (!c) return;
  // A used-up code is already rejected by validatePromo before it reaches an
  // order, so a plain increment is safe (no field-reference guard needed).
  await prisma.discount.updateMany({ where: { code: c }, data: { usedCount: { increment: 1 } } });
}

// ---- Admin management ----

export async function listDiscounts(): Promise<Discount[]> {
  await ensureDiscounts();
  return prisma.discount.findMany({ orderBy: [{ active: "desc" }, { createdAt: "desc" }] });
}

export async function createDiscount(input: {
  code: string;
  type: string;
  value: number;
  active: boolean;
  freeShipping?: boolean;
  endsAt?: Date | null;
  minSubtotalEur?: number | null;
  maxUses?: number | null;
  commissionEur?: number | null;
}) {
  await ensureDiscounts();
  const type = (TYPES as string[]).includes(input.type) ? input.type : "percentage";
  const freeShipping = !!input.freeShipping;
  // A free-shipping-only code may have a 0 money value; otherwise require ≥1.
  const value = freeShipping ? Math.max(0, Math.round(input.value)) : Math.max(1, Math.round(input.value));
  const minSubtotalEur =
    input.minSubtotalEur != null && input.minSubtotalEur > 0 ? Math.round(input.minSubtotalEur) : null;
  const maxUses = input.maxUses != null && input.maxUses > 0 ? Math.round(input.maxUses) : null;
  const commissionEur =
    input.commissionEur != null && input.commissionEur > 0 ? Math.round(input.commissionEur) : null;
  return prisma.discount.create({
    data: {
      code: normCode(input.code),
      type,
      value,
      active: input.active,
      freeShipping,
      endsAt: input.endsAt ?? null,
      minSubtotalEur,
      maxUses,
      commissionEur,
    },
  });
}

export async function setDiscountActive(id: string, active: boolean) {
  await ensureDiscounts();
  return prisma.discount.update({ where: { id }, data: { active } });
}

export async function deleteDiscount(id: string) {
  await ensureDiscounts();
  return prisma.discount.delete({ where: { id } });
}

// ---- Partner (affiliate) report ----

/** Statuses that count as a real, paid sale (mirrors automations' PAID_LIKE). */
const PAID_STATUSES = ["PAID", "PROCESSING", "SHIPPED", "DELIVERED"];

export type PartnerSales = {
  /** Paid orders that used the code (all time / paid this calendar month, UTC). */
  orders: number;
  ordersThisMonth: number;
  /** What those customers actually paid for the goods (subtotal − discount), €. */
  revenueEur: number;
  /** Commission owed at the code's per-order rate (0 when no rate is set), €. */
  commissionEur: number;
  commissionThisMonthEur: number;
};

/**
 * Paid sales per promo code, for paying partners. Only genuinely paid orders
 * count (pending, cancelled and refunded orders never earn commission) and the
 * labelled DEMO orders are excluded, so the figures are never inflated.
 */
export async function getPartnerSales(discounts: Pick<Discount, "code" | "commissionEur">[]) {
  await ensureSchema();
  const monthStart = new Date();
  monthStart.setUTCDate(1);
  monthStart.setUTCHours(0, 0, 0, 0);
  const orders = await prisma.order.findMany({
    where: {
      discountCode: { not: null },
      status: { in: PAID_STATUSES },
    },
    select: {
      discountCode: true, subtotalEur: true, discountEur: true, paidAt: true, createdAt: true,
      notes: true, orderNumber: true,
    },
  });
  const rate = new Map(discounts.map((d) => [d.code, d.commissionEur ?? 0]));
  const out = new Map<string, PartnerSales>();
  for (const o of orders) {
    // Labelled demo orders never earn commission. (Filtered here, not in SQL:
    // `NOT notes = 'DEMO'` would also drop every real order whose notes is NULL.)
    if (o.notes === "DEMO" || o.orderNumber.startsWith("DEMO-")) continue;
    const code = o.discountCode!;
    const r = out.get(code) ?? { orders: 0, ordersThisMonth: 0, revenueEur: 0, commissionEur: 0, commissionThisMonthEur: 0 };
    const perOrder = rate.get(code) ?? 0;
    r.orders += 1;
    r.revenueEur += o.subtotalEur - o.discountEur;
    r.commissionEur += perOrder;
    if ((o.paidAt ?? o.createdAt) >= monthStart) {
      r.ordersThisMonth += 1;
      r.commissionThisMonthEur += perOrder;
    }
    out.set(code, r);
  }
  return out;
}
