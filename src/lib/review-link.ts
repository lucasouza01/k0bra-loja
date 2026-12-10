import "server-only";
import { createHmac, timingSafeEqual } from "crypto";
import { storeLink } from "./email/templates";
import type { EmailLocale } from "./email/templates";
import { prisma } from "./prisma";

/**
 * Signed "write a review" link for one order (sent in the review-request
 * email). The signature means nobody can review someone else's order by
 * guessing order numbers. What they write lands hidden until the owner
 * publishes it in Admin → Reviews.
 */
function sig(orderNumber: string): string {
  return createHmac("sha256", process.env.AUTH_SECRET || "dev-secret")
    .update(`review:${orderNumber}`)
    .digest("hex")
    .slice(0, 32);
}

export function reviewLink(orderNumber: string, locale: EmailLocale): string {
  return storeLink(locale, `/review/${encodeURIComponent(orderNumber)}?t=${sig(orderNumber)}`);
}

export function verifyReviewLink(orderNumber: string, token: string): boolean {
  const a = Buffer.from(sig(orderNumber));
  const b = Buffer.from(token || "");
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Orders that reached the customer (the review email goes 5 days after DELIVERED). */
const REVIEWABLE = new Set(["SHIPPED", "DELIVERED"]);

/** Product names a customer may review for this order (titles of what they bought). */
export async function reviewableNames(orderNumber: string): Promise<string[] | null> {
  const o = await prisma.order.findUnique({ where: { orderNumber }, include: { items: true } });
  if (!o || !REVIEWABLE.has(o.status) || o.notes === "DEMO") return null;
  const ids = o.items.map((i) => i.productId).filter((x): x is string => !!x);
  const products = ids.length ? await prisma.product.findMany({ where: { id: { in: ids } }, select: { id: true, title: true } }) : [];
  const title = new Map(products.map((p) => [p.id, p.title]));
  const names = o.items.map((i) => (i.productId && title.get(i.productId)) || `${i.team} ${i.season}`.trim());
  return [...new Set(names)];
}
