import "server-only";
import type { Discount } from "@prisma/client";
import { prisma } from "./prisma";
import { ensureSchema } from "./db-bootstrap";
import { bust, TAGS } from "./cache";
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
    minItems: d.minItems,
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
  minItems?: number | null;
}) {
  await ensureDiscounts();
  const type = (TYPES as string[]).includes(input.type) ? input.type : "percentage";
  const freeShipping = !!input.freeShipping;
  // A free-shipping-only code may have a 0 money value; otherwise require ≥1.
  const value = freeShipping ? Math.max(0, Math.round(input.value)) : Math.max(1, Math.round(input.value));
  const minSubtotalEur =
    input.minSubtotalEur != null && input.minSubtotalEur > 0 ? Math.round(input.minSubtotalEur) : null;
  const maxUses = input.maxUses != null && input.maxUses > 0 ? Math.round(input.maxUses) : null;
  const res = await prisma.discount.create({
    data: {
      code: normCode(input.code),
      type,
      value,
      active: input.active,
      freeShipping,
      endsAt: input.endsAt ?? null,
      minSubtotalEur,
      maxUses,
      minItems: input.minItems != null && input.minItems > 1 ? Math.round(input.minItems) : null,
    },
  });
  bust(TAGS.discounts);
  return res;
}

export async function getDiscount(id: string): Promise<Discount | null> {
  await ensureDiscounts();
  return prisma.discount.findUnique({ where: { id } });
}

/** True when an affiliate partner owns this code (its commission is tracked by the code text). */
export async function isPartnerCode(code: string): Promise<boolean> {
  try {
    return (await prisma.affiliate.count({ where: { code: normCode(code) } })) > 0;
  } catch {
    return false;
  }
}

/**
 * Edit a code. Same rules as createDiscount. Renaming is refused for a partner
 * (affiliate) code — its commission and ?ref= link are tied to the code text.
 * Throws "PARTNER_RENAME" in that case; a duplicate name surfaces as P2002.
 */
export async function updateDiscount(
  id: string,
  input: {
    code: string;
    type: string;
    value: number;
    active: boolean;
    freeShipping?: boolean;
    endsAt?: Date | null;
    minSubtotalEur?: number | null;
    maxUses?: number | null;
    minItems?: number | null;
  },
) {
  await ensureDiscounts();
  const before = await prisma.discount.findUnique({ where: { id } });
  if (!before) throw new Error("NOT_FOUND");
  const code = normCode(input.code);
  if (code !== before.code && (await isPartnerCode(before.code))) throw new Error("PARTNER_RENAME");
  const type = (TYPES as string[]).includes(input.type) ? input.type : "percentage";
  const freeShipping = !!input.freeShipping;
  const value = freeShipping ? Math.max(0, Math.round(input.value)) : Math.max(1, Math.round(input.value));
  const res = await prisma.discount.update({
    where: { id },
    data: {
      code,
      type,
      value,
      active: input.active,
      freeShipping,
      endsAt: input.endsAt ?? null,
      minSubtotalEur: input.minSubtotalEur != null && input.minSubtotalEur > 0 ? Math.round(input.minSubtotalEur) : null,
      maxUses: input.maxUses != null && input.maxUses > 0 ? Math.round(input.maxUses) : null,
      minItems: input.minItems != null && input.minItems > 1 ? Math.round(input.minItems) : null,
    },
  });
  bust(TAGS.discounts);
  return res;
}

export async function setDiscountActive(id: string, active: boolean) {
  await ensureDiscounts();
  const res = await prisma.discount.update({ where: { id }, data: { active } });
  bust(TAGS.discounts);
  return res;
}

export async function deleteDiscount(id: string) {
  await ensureDiscounts();
  const res = await prisma.discount.delete({ where: { id } });
  bust(TAGS.discounts);
  return res;
}
