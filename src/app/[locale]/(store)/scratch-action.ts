"use server";

import { headers } from "next/headers";
import { getLocale } from "next-intl/server";
import { claimScratchOffer } from "@/lib/scratch";
import type { PromoRule } from "@/data/catalog";
import { ipCountry } from "@/lib/geo";

export type ScratchClaim = { ok: true; code: string; rule: PromoRule } | { ok: false; error: "email" | "unavailable" };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Scratch popup, step 2: save the email (+ optional consent) and reveal the code. */
export async function claimScratchAction(email: string, marketingOptIn: boolean): Promise<ScratchClaim> {
  const clean = String(email ?? "").trim().slice(0, 200);
  if (!EMAIL_RE.test(clean)) return { ok: false, error: "email" };
  try {
    const h = await headers();
    const res = await claimScratchOffer({
      email: clean,
      marketingOptIn: marketingOptIn === true,
      locale: await getLocale().catch(() => "en"),
      country: ipCountry(h),
    });
    return res ? { ok: true, ...res } : { ok: false, error: "unavailable" };
  } catch (e) {
    console.error("[scratch]", e instanceof Error ? e.message : e);
    return { ok: false, error: "unavailable" };
  }
}
