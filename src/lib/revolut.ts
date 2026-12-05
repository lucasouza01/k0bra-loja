import "server-only";
import crypto from "crypto";

/**
 * Revolut Merchant API client (server-only). Accepts customer payments via the
 * Hosted Checkout Page: we create an order with the secret key, redirect the
 * customer to Revolut's checkout_url, and confirm payment through a webhook
 * (never trusting the browser redirect). No card data ever touches this app.
 *
 * Config (environment only — secrets are never committed):
 *   REVOLUT_SECRET_KEY      sk_… (required to enable payments)
 *   REVOLUT_ENV             "production" | "sandbox" (default "sandbox")
 *   REVOLUT_API_VERSION     API date header (default below)
 *   REVOLUT_WEBHOOK_SECRET  wsk_… signing secret for webhook verification
 */

const API_VERSION = process.env.REVOLUT_API_VERSION || "2024-09-01";

function baseUrl(): string {
  return process.env.REVOLUT_ENV === "production"
    ? "https://merchant.revolut.com"
    : "https://sandbox-merchant.revolut.com";
}

/** True when a secret key is configured, so checkout can route through Revolut. */
export function revolutConfigured(): boolean {
  return !!process.env.REVOLUT_SECRET_KEY;
}

/** Widget environment for RevolutCheckout.js ("prod" | "sandbox"). */
export function revolutMode(): "prod" | "sandbox" {
  return process.env.REVOLUT_ENV === "production" ? "prod" : "sandbox";
}

type CreatedOrder = { id: string; token: string; checkoutUrl: string | null; state: string };

function headers(): Record<string, string> {
  return {
    Authorization: `Bearer ${process.env.REVOLUT_SECRET_KEY}`,
    "Content-Type": "application/json",
    Accept: "application/json",
    "Revolut-Api-Version": API_VERSION,
  };
}

/**
 * Create a Merchant order. `amountMinor` is the payable total in minor units
 * (cents). Returns the order id (to reconcile webhooks), the public token and
 * the hosted checkout_url to redirect the customer to.
 */
export async function createRevolutOrder(input: {
  amountMinor: number;
  currency: string;
  orderNumber: string;
  redirectUrl: string;
  customerEmail?: string;
}): Promise<CreatedOrder> {
  if (!revolutConfigured()) throw new Error("REVOLUT_NOT_CONFIGURED");
  const res = await fetch(`${baseUrl()}/api/orders`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({
      amount: Math.max(0, Math.round(input.amountMinor)),
      currency: input.currency,
      // Our own order number, echoed back on the Revolut order for reconciliation.
      merchant_order_ext_ref: input.orderNumber,
      redirect_url: input.redirectUrl,
    }),
    cache: "no-store",
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`REVOLUT_CREATE_FAILED:${res.status}:${body.slice(0, 300)}`);
  }
  const data = (await res.json()) as {
    id: string;
    token: string;
    checkout_url?: string;
    state: string;
  };
  return { id: data.id, token: data.token, checkoutUrl: data.checkout_url ?? null, state: data.state };
}

/**
 * Register a webhook endpoint with Revolut for the ORDER_COMPLETED event and
 * return its signing secret (wsk_…). Revolut has no dashboard toggle for this —
 * it is API-only — so the admin calls this once. Tries the versioned path first,
 * then the legacy one, so it works across Merchant API versions.
 */
export async function registerWebhook(url: string): Promise<{ id: string; signingSecret: string | null }> {
  if (!revolutConfigured()) throw new Error("REVOLUT_NOT_CONFIGURED");
  const body = JSON.stringify({ url, events: ["ORDER_COMPLETED"] });
  const paths = ["/api/1.0/webhooks", "/api/webhooks"];
  let lastErr = "unknown error";
  for (const path of paths) {
    const res = await fetch(`${baseUrl()}${path}`, { method: "POST", headers: headers(), body, cache: "no-store" });
    if (res.ok) {
      const data = (await res.json()) as { id: string; signing_secret?: string };
      return { id: data.id, signingSecret: data.signing_secret ?? null };
    }
    lastErr = `${path} → ${res.status}: ${(await res.text().catch(() => "")).slice(0, 200)}`;
    // Only try the next path when this one doesn't exist; otherwise surface the error.
    if (res.status !== 404 && res.status !== 405) break;
  }
  throw new Error(`REVOLUT_WEBHOOK_REGISTER_FAILED: ${lastErr}`);
}

/**
 * Apple Pay domain validation file, published by Revolut. Apple fetches it from
 * https://<domain>/.well-known/apple-developer-merchantid-domain-association
 * while the domain is being registered (served by our route of that path).
 */
export const APPLE_PAY_DOMAIN_FILE_URL =
  process.env.REVOLUT_APPLE_PAY_FILE_URL ||
  "https://assets.revolut.com/api-docs/merchant-api/files/apple-developer-merchantid-domain-association";

/**
 * Register a domain for Apple Pay with Revolut (API-only). Revolut then asks
 * Apple to verify it via the validation file above. Tries the current and the
 * legacy endpoint path. Safe to repeat.
 */
export async function registerApplePayDomain(domain: string): Promise<void> {
  if (!revolutConfigured()) throw new Error("REVOLUT_NOT_CONFIGURED");
  const body = JSON.stringify({ domain });
  const paths = ["/api/apple-pay/domains/register", "/api/1.0/apple-pay/domains/register"];
  let lastErr = "unknown error";
  for (const path of paths) {
    const res = await fetch(`${baseUrl()}${path}`, { method: "POST", headers: headers(), body, cache: "no-store" });
    if (res.ok) return;
    lastErr = `${path} → ${res.status}: ${(await res.text().catch(() => "")).slice(0, 300)}`;
    if (res.status !== 404 && res.status !== 405) break;
  }
  throw new Error(lastErr);
}

/** True when the webhook signing secret is configured. */
export function revolutWebhookConfigured(): boolean {
  return !!process.env.REVOLUT_WEBHOOK_SECRET;
}

/** Fetch an order's current state from Revolut (defensive re-check). */
export async function getRevolutOrder(
  id: string,
): Promise<{ state: string; amountMinor: number | null; checkoutUrl: string | null; ref: string | null } | null> {
  if (!revolutConfigured()) return null;
  const res = await fetch(`${baseUrl()}/api/orders/${encodeURIComponent(id)}`, {
    headers: headers(),
    cache: "no-store",
  });
  if (!res.ok) return null;
  const data = (await res.json()) as {
    state: string;
    amount?: number;
    checkout_url?: string;
    merchant_order_ext_ref?: string;
  };
  return {
    state: String(data.state ?? "").toUpperCase(),
    amountMinor: typeof data.amount === "number" ? data.amount : null,
    checkoutUrl: data.checkout_url ?? null,
    ref: data.merchant_order_ext_ref ?? null, // our order number
  };
}

/**
 * Verify a webhook delivery. Revolut signs each payload with HMAC-SHA256 over
 * `v1.{timestamp}.{rawBody}`, hex-encoded, using the endpoint's signing secret,
 * and sends it in `Revolut-Signature` with the timestamp in
 * `Revolut-Request-Timestamp`. We compare against the RAW body — never a
 * re-serialised copy. Returns false when no secret is configured.
 */
export function verifyRevolutWebhook(rawBody: string, signatureHeader: string | null, timestamp: string | null): boolean {
  const secret = process.env.REVOLUT_WEBHOOK_SECRET;
  if (!secret || !signatureHeader || !timestamp) return false;
  const payload = `v1.${timestamp}.${rawBody}`;
  const expected = "v1=" + crypto.createHmac("sha256", secret).update(payload).digest("hex");
  // The header may carry several space/comma-separated signatures; accept any match.
  const candidates = signatureHeader.split(/[,\s]+/).filter(Boolean);
  return candidates.some((sig) => {
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  });
}
