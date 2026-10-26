import "server-only";
import type { Discount } from "@prisma/client";
import { prisma } from "./prisma";
import { ensureSchema } from "./db-bootstrap";
import type { PromoRule, PromoType } from "@/data/catalog";

const TYPES: PromoType[] = ["percentage", "flat"];
const normCode = (c: string) => c.trim().toUpperCase().replace(/\s+/g, "");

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

/** Look up an active code and return a client-safe rule, or null. */
export async function findActiveDiscount(code: string): Promise<PromoRule | null> {
  await ensureDiscounts();
  const c = normCode(code);
  if (!c) return null;
  const d = await prisma.discount.findFirst({ where: { code: c, active: true } });
  return d ? { code: d.code, type: d.type as PromoType, value: d.value } : null;
}

// ---- Admin management ----

export async function listDiscounts(): Promise<Discount[]> {
  await ensureDiscounts();
  return prisma.discount.findMany({ orderBy: [{ active: "desc" }, { createdAt: "desc" }] });
}

export async function createDiscount(input: { code: string; type: string; value: number; active: boolean }) {
  await ensureDiscounts();
  const type = (TYPES as string[]).includes(input.type) ? input.type : "percentage";
  const value = Math.max(1, Math.round(input.value));
  return prisma.discount.create({ data: { code: normCode(input.code), type, value, active: input.active } });
}

export async function setDiscountActive(id: string, active: boolean) {
  await ensureDiscounts();
  return prisma.discount.update({ where: { id }, data: { active } });
}

export async function deleteDiscount(id: string) {
  await ensureDiscounts();
  return prisma.discount.delete({ where: { id } });
}
