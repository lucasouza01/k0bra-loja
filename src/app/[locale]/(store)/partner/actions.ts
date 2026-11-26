"use server";

import { revalidatePath } from "next/cache";
import { acceptTermsByToken, savePayoutDetailsByToken, trackRefVisit } from "@/lib/affiliates";
import type { PromoRule } from "@/data/catalog";

/**
 * Storefront: a visitor opened an affiliate `?ref=` link. Counts the visit (the
 * browser only asks with count=true once a day per code) and returns the promo
 * rule to apply to the bag, or null for an unknown / paused code.
 */
export async function refVisitAction(code: string, count: boolean): Promise<PromoRule | null> {
  try {
    return await trackRefVisit(String(code ?? ""), !!count);
  } catch {
    return null; // never break the storefront over attribution
  }
}

/** Partner page: accept the programme rules (required before seeing the code). */
export async function acceptTermsAction(token: string): Promise<void> {
  await acceptTermsByToken(String(token ?? ""));
  revalidatePath("/[locale]/partner/[token]", "page");
}

/** Partner page: save the email + payout method they want to be paid with. */
export async function savePayoutAction(
  token: string,
  input: { email: string; method: string; details: string },
): Promise<"ok" | "invalid" | "notFound"> {
  const res = await savePayoutDetailsByToken(String(token ?? ""), {
    email: String(input?.email ?? ""),
    method: String(input?.method ?? ""),
    details: String(input?.details ?? ""),
  });
  if (res === "ok") revalidatePath("/[locale]/partner/[token]", "page");
  return res;
}
