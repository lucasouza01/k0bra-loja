"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { createDiscount, deleteDiscount, setDiscountActive, updateDiscount } from "@/lib/discounts";
import { Prisma } from "@prisma/client";

/** Create a new promo code from the admin form. */
export async function createDiscountAction(formData: FormData) {
  if (!(await getSession())) redirect("/admin/login");
  // Nothing is mandatory: a blank code is generated.
  const code = String(formData.get("code") ?? "").trim() || `K0BRA${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  const type = String(formData.get("type") ?? "percentage");
  const rawValue = Math.round(Number(formData.get("value")));
  const freeShipping = formData.get("freeShipping") === "on";
  // Blank value: 10 (%) — unless it's a free-shipping code, then just free shipping.
  const value = Number.isFinite(rawValue) && rawValue > 0 ? rawValue : freeShipping ? 0 : 10;
  // Optional conditions. Empty inputs → no condition (null).
  const num = (k: string) => {
    const n = Number(formData.get(k));
    return Number.isFinite(n) && n > 0 ? Math.round(n) : null;
  };
  const endsRaw = String(formData.get("endsAt") ?? "").trim();
  // A date input yields "YYYY-MM-DD"; treat it as the end of that day (UTC).
  const endsAt = endsRaw ? new Date(`${endsRaw}T23:59:59Z`) : null;
  const minSubtotalEur = num("minSubtotalEur");
  const maxUses = num("maxUses");
  try {
    await createDiscount({
      code,
      type,
      value: value > 0 ? value : 0,
      active: true,
      freeShipping,
      endsAt: endsAt && !Number.isNaN(endsAt.getTime()) ? endsAt : null,
      minSubtotalEur,
      maxUses,
      minItems: num("minItems"),
    });
  } catch (e) {
    // Duplicate code (unique constraint) → report it rather than crashing.
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      redirect("/admin/discounts?error=duplicate");
    }
    throw e;
  }
  revalidatePath("/admin/discounts");
  redirect("/admin/discounts");
}

/**
 * Save edits to an existing code (value, type, conditions, expiry, free
 * shipping, on/off — and the code text itself, unless it's a partner code).
 */
export async function updateDiscountAction(id: string, formData: FormData) {
  if (!(await getSession())) redirect("/admin/login");
  const back = `/admin/discounts?edit=${encodeURIComponent(id)}`;
  const code = String(formData.get("code") ?? "").trim() || `K0BRA${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  const type = String(formData.get("type") ?? "percentage");
  const rawValue = Math.round(Number(formData.get("value")));
  const freeShipping = formData.get("freeShipping") === "on";
  // Blank value: 10 (%) — unless it's a free-shipping code, then just free shipping.
  const value = Number.isFinite(rawValue) && rawValue > 0 ? rawValue : freeShipping ? 0 : 10;
  const num = (k: string) => {
    const n = Number(formData.get(k));
    return Number.isFinite(n) && n > 0 ? Math.round(n) : null;
  };
  const endsRaw = String(formData.get("endsAt") ?? "").trim();
  const endsAt = endsRaw ? new Date(`${endsRaw}T23:59:59Z`) : null;
  try {
    await updateDiscount(id, {
      code,
      type,
      value: value > 0 ? value : 0,
      active: formData.get("active") === "on",
      freeShipping,
      endsAt: endsAt && !Number.isNaN(endsAt.getTime()) ? endsAt : null,
      minSubtotalEur: num("minSubtotalEur"),
      maxUses: num("maxUses"),
      minItems: num("minItems"),
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") redirect(`${back}&error=duplicate`);
    if (e instanceof Error && e.message === "PARTNER_RENAME") redirect(`${back}&error=partner`);
    throw e;
  }
  revalidatePath("/admin/discounts");
  redirect("/admin/discounts?saved=1");
}

/** Toggle a code's active status (turn a promo on or off). */
export async function toggleDiscountAction(id: string, active: boolean) {
  if (!(await getSession())) redirect("/admin/login");
  await setDiscountActive(id, active);
  revalidatePath("/admin/discounts");
  redirect("/admin/discounts");
}

/** Permanently delete a promo code. */
export async function deleteDiscountAction(id: string) {
  if (!(await getSession())) redirect("/admin/login");
  await deleteDiscount(id);
  revalidatePath("/admin/discounts");
  redirect("/admin/discounts");
}
