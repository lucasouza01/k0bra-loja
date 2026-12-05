import "server-only";
import { createHmac, timingSafeEqual } from "crypto";
import { siteUrl } from "./email/provider";

/**
 * Signed "complete your payment" link for one unpaid order (used in the
 * reminder emails). The signature means nobody can open someone else's order by
 * guessing order numbers; the link only ever leads to paying that order.
 */
function sig(orderNumber: string): string {
  return createHmac("sha256", process.env.AUTH_SECRET || "dev-secret")
    .update(`pay:${orderNumber}`)
    .digest("hex")
    .slice(0, 32);
}

export function payLink(orderNumber: string): string {
  return `${siteUrl()}/api/pay/${encodeURIComponent(orderNumber)}?t=${sig(orderNumber)}`;
}

export function verifyPayLink(orderNumber: string, token: string): boolean {
  const a = Buffer.from(sig(orderNumber));
  const b = Buffer.from(token || "");
  return a.length === b.length && timingSafeEqual(a, b);
}
