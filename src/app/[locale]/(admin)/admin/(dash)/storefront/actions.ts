"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { setSettings } from "@/lib/settings";
import { getSession } from "@/lib/auth";

export async function updateMediaAction(formData: FormData) {
  if (!(await getSession())) redirect("/admin/login");
  const heroImageUrl = String(formData.get("heroImageUrl") ?? "").trim();
  const heroImageMobileUrl = String(formData.get("heroImageMobileUrl") ?? "").trim();
  const heroBadge = String(formData.get("heroBadge") ?? "").trim().slice(0, 40);
  await setSettings({ heroImageUrl, heroImageMobileUrl, heroBadge });
  revalidatePath("/admin/storefront");
  redirect("/admin/storefront?ok=media");
}
