import "server-only";
import { getTranslations } from "next-intl/server";
import { AFFILIATE } from "@/data/affiliate";

/*
 * Outreach message templates (first DM, follow-up, welcome) in the page's
 * language. Copy lives in the `outreach` message namespace. These are drafts the
 * owner copies and sends by hand — nothing here sends a message.
 */

export const OUTREACH_LOCALES = ["en", "pt", "es", "fr"] as const;
export type OutreachLocale = (typeof OUTREACH_LOCALES)[number];

export function asLocale(l: string | null | undefined): OutreachLocale {
  return (OUTREACH_LOCALES as readonly string[]).includes(l ?? "") ? (l as OutreachLocale) : "en";
}

export async function dmTemplate(locale: string, handle: string, compliment?: string | null): Promise<string> {
  const t = await getTranslations({ locale: asLocale(locale), namespace: "outreach" });
  return t("dm", {
    handle,
    compliment: compliment?.trim() || t("complimentDefault"),
    pct: AFFILIATE.discountPct,
    eur: AFFILIATE.commissionEur,
  });
}

export async function followupTemplate(locale: string, handle: string): Promise<string> {
  const t = await getTranslations({ locale: asLocale(locale), namespace: "outreach" });
  return t("followup", { handle, pct: AFFILIATE.discountPct, eur: AFFILIATE.commissionEur });
}

export async function welcomeTemplate(
  locale: string,
  input: { handle: string; code: string; link: string; partner: string },
): Promise<string> {
  const t = await getTranslations({ locale: asLocale(locale), namespace: "outreach" });
  return t("welcome", { ...input, pct: AFFILIATE.discountPct, eur: AFFILIATE.commissionEur });
}
