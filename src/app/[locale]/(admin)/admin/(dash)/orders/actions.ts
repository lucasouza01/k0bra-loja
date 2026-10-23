"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { setOrderStatus, updateOrderMeta } from "@/lib/orders";
import { getSession } from "@/lib/auth";
import { ORDER_STATUSES } from "../_components/order-status";

export async function setStatusAction(id: string, formData: FormData) {
  if (!(await getSession())) redirect("/admin/login");
  const status = String(formData.get("status") ?? "PENDING");
  if (!(ORDER_STATUSES as readonly string[]).includes(status)) return;
  await setOrderStatus(id, status);
  revalidatePath(`/admin/orders/${id}`);
  revalidatePath("/admin/orders");
  redirect(`/admin/orders/${id}`);
}

export async function saveOrderMetaAction(id: string, formData: FormData) {
  if (!(await getSession())) redirect("/admin/login");
  const str = (k: string) => {
    const v = String(formData.get(k) ?? "").trim();
    return v === "" ? null : v;
  };
  await updateOrderMeta(id, {
    trackingCode: str("trackingCode"),
    carrier: str("carrier"),
    notes: str("notes"),
  });
  revalidatePath(`/admin/orders/${id}`);
  redirect(`/admin/orders/${id}`);
}
