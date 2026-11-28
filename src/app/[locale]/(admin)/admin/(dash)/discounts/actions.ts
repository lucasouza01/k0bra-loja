"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { createDiscount, deleteDiscount, setDiscountActive } from "@/lib/discounts";
import { Prisma } from "@prisma/client";

/** Create a new promo code from the admin form. */
export async function createDiscountAction(formData: FormData) {
  if (!(await getSession())) redirect("/admin/login");
  const code = String(formData.get("code") ?? "").trim();
  const type = String(formData.get("type") ?? "percentage");
  const value = Math.round(Number(formData.get("value")));
  const freeShipping = formData.get("freeShipping") === "on";
  // A free-shipping-only code can have a 0 money value; otherwise value must be > 0.
  if (!code || !Number.isFinite(value) || (value <= 0 && !freeShipping)) {
    redirect("/admin/discounts?error=invalid");
  }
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
  const commissionEur = num("commissionEur");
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
      commissionEur,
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
