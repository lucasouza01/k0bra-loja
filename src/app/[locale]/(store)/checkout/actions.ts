"use server";

import {
  BUNDLE,
  bestDeal,
  bundleDiscountEur,
  bundleOn,
  promoFreeShipping,
  effectivePrice,
  personalizationEur,
  sanitizeShirtName,
  sanitizeShirtNumber,
  shippingCentsFor,
  type Colorway,
} from "@/data/catalog";
import { patchLabelFor } from "@/data/patches";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { createOrder, setOrderRevolutId } from "@/lib/orders";
import { findActiveDiscount, redeemDiscount, validatePromo, type PromoReason } from "@/lib/discounts";
import { createRevolutOrder, revolutConfigured, revolutMode } from "@/lib/revolut";
import { getCurrentUser } from "@/lib/user-auth";
import { getSettings } from "@/lib/settings";
import { getLocale } from "next-intl/server";
import { onOrderPlaced } from "@/lib/automations";

export type PlaceOrderInput = {
  email: string;
  firstName: string;
  lastName: string;
  address: string;
  city: string;
  postal: string;
  country: string;
  /** Optional phone number for the carrier. */
  phone?: string;
  deliveryMethod: string;
  /** Optional promo code; re-validated and re-priced server-side below. */
  promoCode?: string;
  items: {
    productId: string;
    /** Product slug — fallback lookup when a stale bag holds an old product id. */
    slug?: string;
    size: string;
    patch: string;
    quantity: number;
    name?: string;
    number?: string;
    kitChoice?: string;
  }[];
};

export type PlaceOrderResult = {
  orderNumber?: string;
  /** Revolut order public token for the embedded checkout popup (RevolutCheckout.js). */
  payToken?: string;
  /** Widget environment for the popup ("prod" | "sandbox"). */
  payMode?: "prod" | "sandbox";
  /** Hosted checkout URL — fallback if the embedded popup can't be used. */
  paymentUrl?: string;
  /** When anything failed, a reason (error code or provider message). */
  error?: string;
  /** With error UNKNOWN_PRODUCT: slugs / ids of bag items that no longer exist. */
  unknownItems?: string[];
};

/**
 * Record an order from a checkout submission. Prices and product details are
 * taken from the database (authoritative), never trusted from the client. When
 * Revolut is configured, a Merchant order is created and the hosted checkout
 * URL is returned so the customer can pay; otherwise the order is stored as
 * PENDING / unpaid (no payment is processed or simulated).
 */
export async function placeOrder(input: PlaceOrderInput): Promise<PlaceOrderResult> {
  // Minimum viable details to ship an order. Last name is optional (the
  // checkout collects a single full-name field).
  const required = [input.firstName, input.email, input.address, input.city, input.postal, input.country];
  if (required.some((v) => !v || !v.trim())) return { error: "MISSING_FIELDS" };
  if (!input.email.includes("@")) return { error: "MISSING_FIELDS" };
  if (!input.items?.length) return { error: "EMPTY" };

  try {
    // Look products up by id, and by slug as a fallback: the bag lives in the
    // customer's browser, so after a catalogue re-import / restore it can hold
    // ids that no longer exist while the same product lives on under its slug.
    const ids = [...new Set(input.items.map((i) => i.productId).filter(Boolean))];
    const slugs = [...new Set(input.items.map((i) => i.slug ?? "").filter(Boolean))];
    const products = await prisma.product.findMany({
      where: { OR: [{ id: { in: ids } }, { slug: { in: slugs } }] },
    });
    const byId = new Map(products.map((p) => [p.id, p]));
    const bySlug = new Map(products.map((p) => [p.slug, p]));
    const find = (i: PlaceOrderInput["items"][number]) =>
      byId.get(i.productId) ?? (i.slug ? bySlug.get(i.slug) : undefined);

    // Items that no longer exist at all (deleted / archived) — tell the client
    // which ones so it can drop them from the bag instead of a vague error.
    const unknownItems = input.items
      .filter((i) => {
        const p = find(i);
        return !p || p.status === "archived";
      })
      .map((i) => i.slug || i.productId);
    if (unknownItems.length) return { error: "UNKNOWN_PRODUCT", unknownItems };

    const items = input.items.map((i) => {
    const p = find(i)!;
    // Personalization is re-sanitised and re-priced server-side — never trusted
    // from the client. The surcharge is folded into the authoritative unit price.
    const name = sanitizeShirtName(i.name ?? "");
    const number = sanitizeShirtNumber(i.number ?? "");
    const surcharge = personalizationEur({ name, number });
    const base = effectivePrice(p); // sale price when on sale, else regular — from DB
    const kit = ["home", "away", "third", "fourth"].includes(i.kitChoice ?? "") ? i.kitChoice! : p.kit;
    // Re-validate the chosen patch against what this shirt can actually carry
    // (league / year-gated trophy), storing the real label — never a patch the
    // team hadn't earned. An invalid choice falls back to no patch.
    const patch = patchLabelFor({ title: p.title, season: p.season, collection: p.collection }, i.patch) ?? "No patch";
    return {
      baseEur: base, // for the 3-for-€120 bundle (personalisation excluded)
      productId: p.id,
      team: p.team,
      kit,
      season: p.season,
      size: i.size,
      patch,
      quantity: Math.max(1, Math.min(10, Math.round(i.quantity))),
      priceEur: base + surcharge, // authoritative price from DB + surcharge
      nameOnShirt: name || null,
      numberOnShirt: number || null,
      colorway: p.colorway as unknown as Colorway,
    };
  });

  // Re-validate the promo code server-side (authoritative) and compute the
  // discount from the authoritative subtotal — never trust an amount from the
  // client. An invalid/inactive code is silently ignored (no discount applied).
  const subtotal = items.reduce((s, i) => s + i.priceEur * i.quantity, 0);
  const rule = input.promoCode ? await findActiveDiscount(input.promoCode, subtotal) : null;
  const itemCount = items.reduce((n, i) => n + i.quantity, 0);
  // Automatic 3-for-€120 bundle (Admin → Storefront). One promo at a time: the
  // larger of the code and the bundle wins (a tie keeps the code).
  const bundleEur = bundleOn((await getSettings()).bundle3for120)
    ? bundleDiscountEur(items.flatMap((i) => Array<number>(i.quantity).fill(i.baseEur)))
    : 0;
  const deal = bestDeal(rule, subtotal, itemCount, bundleEur);
  const discountEur = deal.discountEur;
  const codeUsed = deal.source === "code" ? rule : null; // only a code that applied is redeemed
  // Shipping is authoritative here (in cents) — free over the threshold or with a
  // free-shipping coupon, never trusted from the client.
  const shippingCents = shippingCentsFor(input.deliveryMethod, subtotal, deal.source !== "bundle" && promoFreeShipping(rule, subtotal, itemCount));
  const payableCents = Math.max(0, subtotal - discountEur) * 100 + shippingCents;

  // Link the order to the signed-in customer (if any) — read from the session
  // cookie server-side, never trusted from the client — so it shows in their
  // account history. Guests check out with a null userId.
  const user = await getCurrentUser();

  const { orderNumber } = await createOrder({
    userId: user?.id ?? null,
    email: input.email.trim(),
    firstName: input.firstName.trim(),
    lastName: input.lastName.trim(),
    address: input.address.trim(),
    city: input.city.trim(),
    postal: input.postal.trim(),
    country: input.country.trim(),
    phone: typeof input.phone === "string" ? input.phone.replace(/[^\d+()\s-]/g, "").trim().slice(0, 40) : null,
    deliveryMethod: input.deliveryMethod,
    locale: await getLocale().catch(() => "en"),
    discountCode: deal.source === "bundle" ? BUNDLE.code : rule?.code ?? null,
    discountEur,
    shippingEur: shippingCents, // column stores the cents value
    items: items.map(({ baseEur: _b, ...i }) => i), // eslint-disable-line @typescript-eslint/no-unused-vars
  });

  // Count the redemption once the order exists (a used-up code is then rejected
  // for the next customer). Best-effort — never block the order on it.
  if (codeUsed && discountEur > 0) {
    try {
      await redeemDiscount(codeUsed.code);
    } catch {
      /* non-critical */
    }
  }

  // Order automations. Without a payment gateway this sends the "order
  // received" email now; with one, the confirmation waits for the payment.
  await onOrderPlaced(orderNumber);

  // When Revolut is configured, create a Merchant order for the authoritative
  // payable total and hand back the hosted checkout URL to redirect the
  // customer to. Payment is confirmed later by the webhook, never here. If
  // Revolut is not configured, the order stays PENDING / unpaid (no payment).
  if (revolutConfigured()) {
    try {
      const h = await headers();
      const host = h.get("x-forwarded-host") ?? h.get("host");
      const proto = h.get("x-forwarded-proto") ?? "https";
      const origin = host ? `${proto}://${host}` : "";
      const rev = await createRevolutOrder({
        amountMinor: payableCents,
        currency: "EUR",
        orderNumber,
        redirectUrl: `${origin}/checkout/complete?order=${encodeURIComponent(orderNumber)}`,
        customerEmail: input.email.trim(),
      });
      // Storing the id is best-effort — don't let it block the payment redirect.
      try {
        await setOrderRevolutId(orderNumber, rev.id);
      } catch {
        /* column/DB hiccup — webhook can still match by order number */
      }
      // Prefer the embedded popup (customer stays on the store) via the order
      // token; keep the hosted URL as a fallback.
      if (rev.token) {
        return { orderNumber, payToken: rev.token, payMode: revolutMode(), paymentUrl: rev.checkoutUrl ?? undefined };
      }
      if (rev.checkoutUrl) return { orderNumber, paymentUrl: rev.checkoutUrl };
      return { orderNumber, error: "PAYMENT_NO_URL" };
    } catch (e) {
      // Surface the real reason so payment issues can be diagnosed, rather than
      // silently showing a success the customer never paid for. The order stays
      // PENDING and can be managed from the admin.
      return { orderNumber, error: e instanceof Error ? e.message : "PAYMENT_FAILED" };
    }
  }

    return { orderNumber };
  } catch (e) {
    // Any failure before/at order creation (DB, promo, product lookup) —
    // return the real message so it can be seen and diagnosed.
    return { error: e instanceof Error ? e.message : String(e) };
  }
}

/**
 * Validate a promo code for live display in the cart/checkout. Returns the
 * client-safe rule when the code is active, else an error flag. The amount is
 * re-validated again at order placement (above), so this is display-only.
 */
export async function applyPromoAction(
  code: string,
  subtotalEur?: number,
): Promise<
  | { ok: true; rule: { code: string; type: string; value: number; minSubtotalEur?: number | null; freeShipping?: boolean | null; minItems?: number | null } }
  | { ok: false; reason: PromoReason }
> {
  const res = await validatePromo(code ?? "", subtotalEur);
  if (!res.ok) return { ok: false, reason: res.reason };
  return { ok: true, rule: res.rule };
}
