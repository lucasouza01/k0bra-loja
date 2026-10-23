"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { setOrderStatus } from "@/lib/orders";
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
