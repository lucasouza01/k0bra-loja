"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import {
  AffiliateError,
  createAffiliate,
  deletePayout,
  recordPayout,
  setAffiliateState,
  suggestCodes,
  updateAffiliateAdmin,
} from "@/lib/affiliates";

async function guard() {
  if (!(await getSession())) redirect("/admin/login");
}

const BASE = "/admin/affiliates";

/** Code ideas for a handle (readable, unused). */
export async function suggestCodesAction(handle: string, name = ""): Promise<string[]> {
  await guard();
  return suggestCodes(String(handle ?? ""), String(name ?? ""));
}

/** Create a partner (20% code + private page) — from the form or a CRM card. */
export async function createAffiliateAction(formData: FormData) {
  await guard();
  const prospectId = String(formData.get("prospectId") ?? "") || null;
  const back = prospectId ? `${BASE}/crm/${prospectId}` : `${BASE}/partners`;
  let id: string;
  try {
    const aff = await createAffiliate({
      handle: String(formData.get("handle") ?? ""),
      name: String(formData.get("name") ?? ""),
      code: String(formData.get("code") ?? ""),
      locale: String(formData.get("locale") ?? "en"),
      prospectId,
    });
    id = aff.id;
  } catch (e) {
    if (e instanceof AffiliateError) redirect(`${back}?error=${e.message}`);
    throw e;
  }
  revalidatePath(BASE, "layout");
  redirect(`${BASE}/partners/${id}?welcome=1`);
}

export async function setAffiliateStateAction(id: string, state: "active" | "paused" | "ended" | "fraud", reason = "") {
  await guard();
  await setAffiliateState(id, { active: state === "active", fraud: state === "fraud", reason: reason || state });
  revalidatePath(BASE, "layout");
}

export async function updateAffiliateAction(id: string, formData: FormData) {
  await guard();
  await updateAffiliateAdmin(id, {
    email: String(formData.get("email") ?? ""),
    name: String(formData.get("name") ?? ""),
    locale: String(formData.get("locale") ?? ""),
  });
  revalidatePath(BASE, "layout");
}

export async function recordPayoutAction(id: string, formData: FormData) {
  await guard();
  try {
    await recordPayout(id, Number(formData.get("amount")), String(formData.get("note") ?? ""));
  } catch (e) {
    if (!(e instanceof AffiliateError)) throw e;
  }
  revalidatePath(BASE, "layout");
}

export async function deletePayoutAction(payoutId: string) {
  await guard();
  await deletePayout(payoutId);
  revalidatePath(BASE, "layout");
}
