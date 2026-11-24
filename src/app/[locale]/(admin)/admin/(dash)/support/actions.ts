"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { setMessageHandled, deleteContactMessage } from "@/lib/contact";

async function guard() {
  if (!(await getSession())) redirect("/admin/login");
}

export async function toggleMessageHandledAction(id: string, handled: boolean) {
  await guard();
  await setMessageHandled(id, handled);
  revalidatePath("/admin/support");
}

export async function deleteMessageAction(id: string) {
  await guard();
  await deleteContactMessage(id);
  revalidatePath("/admin/support");
}
