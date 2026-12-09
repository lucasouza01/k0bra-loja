"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { saveSocialStats, STAT_KEYS } from "@/lib/social";

/** "Atualizar números" in the calendar's "Onde estamos". */
export async function saveSocialStatsAction(form: FormData) {
  if (!(await getSession())) redirect("/admin/login");
  const v: Record<string, string> = {};
  for (const k of STAT_KEYS) v[k] = String(form.get(k) ?? "");
  await saveSocialStats(v);
  revalidatePath("/admin/social");
  redirect("/admin/social");
}
