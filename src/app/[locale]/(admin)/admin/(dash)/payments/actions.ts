"use server";

import { headers } from "next/headers";
import { getSession } from "@/lib/auth";
import { registerApplePayDomain, registerWebhook } from "@/lib/revolut";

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

export type ApplePayDomainResult = {
  file: { ok: boolean; detail: string };
  domains: { domain: string; ok: boolean; error?: string }[];
};

/**
 * Apple Pay setup: check the validation file is served on this site, then
 * register the domain the store is served from with Revolut. Admin-only; safe to repeat.
 */
export async function registerApplePayDomainsAction(): Promise<ApplePayDomainResult> {
  if (!(await getSession())) return { file: { ok: false, detail: "Not authorised." }, domains: [] };
  const h = await headers();
  const host = (h.get("x-forwarded-host") ?? h.get("host") ?? "").split(":")[0];
  // Register the public store domain (SITE_URL, i.e. www — k0bra.store
  // redirects there and Apple's verification does not follow redirects) and
  // the host this admin was opened on, when different (e.g. a workers.dev URL).
  let siteHost = "";
  try {
    siteHost = process.env.SITE_URL ? new URL(process.env.SITE_URL).hostname : "";
  } catch { /* bad SITE_URL → host only */ }
  const domains = [...new Set([siteHost, host].filter(Boolean))];

  // 1) The file Apple will fetch must be reachable on this site.
  let file: ApplePayDomainResult["file"];
  try {
    const r = await fetch(`https://${domains[0] ?? host}/.well-known/apple-developer-merchantid-domain-association`, { cache: "no-store" });
    const text = await r.text();
    file = r.ok && text.length > 100
      ? { ok: true, detail: `Served (${text.length} bytes).` }
      : { ok: false, detail: `HTTP ${r.status} — the validation file is not being served.` };
  } catch (e) {
    file = { ok: false, detail: e instanceof Error ? e.message : "Could not reach the validation file." };
  }

  // 2) Register each domain with Revolut.
  const results: ApplePayDomainResult["domains"] = [];
  for (const domain of domains) {
    try {
      await registerApplePayDomain(domain);
      results.push({ domain, ok: true });
    } catch (e) {
      results.push({ domain, ok: false, error: e instanceof Error ? e.message : "Failed." });
    }
  }
  return { file, domains: results };
}
