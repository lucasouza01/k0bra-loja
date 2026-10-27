"use server";

import { headers } from "next/headers";
import { getSession } from "@/lib/auth";
import { registerWebhook } from "@/lib/revolut";

export type RegisterWebhookResult =
  | { ok: true; webhookUrl: string; signingSecret: string | null }
  | { ok: false; error: string };

/**
 * Register this site's /api/revolut/webhook endpoint with Revolut (API-only;
 * there is no dashboard toggle) and return the signing secret to copy into the
 * REVOLUT_WEBHOOK_SECRET env var. Admin-only.
 */
export async function registerRevolutWebhookAction(): Promise<RegisterWebhookResult> {
  if (!(await getSession())) return { ok: false, error: "Not authorised." };
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "https";
  if (!host) return { ok: false, error: "Could not determine the site URL." };
  const webhookUrl = `${proto}://${host}/api/revolut/webhook`;
  try {
    const { signingSecret } = await registerWebhook(webhookUrl);
    return { ok: true, webhookUrl, signingSecret };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Failed to register webhook." };
  }
}
