"use server";

import { bust, TAGS } from "@/lib/cache";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ensureSchema } from "@/lib/db-bootstrap";
import { AUTOMATIONS, runDailyJobs, sendTestEmail } from "@/lib/automations";

/** Turn one automation on or off (stored as the `auto.<key>` setting). */
export async function toggleAutomationAction(key: string, enable: boolean) {
  if (!(await getSession())) redirect("/admin/login");
  if (!AUTOMATIONS.some((a) => a.key === key)) return;
  await ensureSchema();
  const settingKey = `auto.${key}`;
  if (enable) await prisma.setting.deleteMany({ where: { key: settingKey } });
  else await prisma.setting.upsert({ where: { key: settingKey }, update: { value: "off" }, create: { key: settingKey, value: "off" } });
  bust(TAGS.settings);
  revalidatePath("/admin/automations");
}

export async function sendTestEmailAction() {
  if (!(await getSession())) redirect("/admin/login");
  const result = await sendTestEmail();
  redirect(`/admin/automations?test=${result}`);
}

/** Run the scheduled automations now (same code path as the daily cron). */
export async function runDailyNowAction() {
  if (!(await getSession())) redirect("/admin/login");
  const summary = await runDailyJobs();
  redirect(`/admin/automations?ran=${encodeURIComponent(JSON.stringify(summary)).slice(0, 1500)}`);
}
