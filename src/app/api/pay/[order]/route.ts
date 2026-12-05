import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureSchema } from "@/lib/db-bootstrap";
import { verifyPayLink } from "@/lib/pay-link";
import { createRevolutOrder, getRevolutOrder, revolutConfigured } from "@/lib/revolut";
import { setOrderRevolutId } from "@/lib/orders";
import { markPaidByOrderNumber } from "@/lib/automations";
import { siteUrl } from "@/lib/email/provider";

export const dynamic = "force-dynamic";

/**
 * "Complete your payment" link from the reminder emails:
 * /api/pay/<orderNumber>?t=<signature>
 *
 * - paid already → the order's confirmation page
 * - still unpaid → Revolut's secure payment page for THIS order, reusing the
 *   existing Revolut payment when it's still open for the same amount, else
 *   creating a fresh one for the order's current total
 * - cancelled / unknown / bad signature → the store
 * Never marks anything paid on its own: payment is confirmed by the webhook.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ order: string }> }) {
  const { order: orderNumber } = await params;
  const token = req.nextUrl.searchParams.get("t") ?? "";
  const base = siteUrl() || req.nextUrl.origin;
  const home = NextResponse.redirect(`${base}/`);
  if (!verifyPayLink(orderNumber, token)) return home;

  await ensureSchema();
  const o = await prisma.order.findUnique({ where: { orderNumber } });
  if (!o) return home;
  const locale = o.locale && o.locale !== "en" ? `/${o.locale}` : "";
  const complete = NextResponse.redirect(
    `${base}${locale}/checkout/complete?order=${encodeURIComponent(o.orderNumber)}`,
  );
  if (o.status !== "PENDING") return o.status === "CANCELLED" ? home : complete;
  if (!revolutConfigured()) return home;

  const payableMinor = Math.max(0, o.subtotalEur - o.discountEur) * 100 + (o.shippingEur ?? 0);

  // Reuse the open Revolut payment when it matches the current total.
  if (o.revolutOrderId) {
    const remote = await getRevolutOrder(o.revolutOrderId).catch(() => null);
    if (remote?.state === "COMPLETED") {
      await markPaidByOrderNumber(o.orderNumber); // webhook may still be on its way
      return complete;
    }
    if (remote?.state === "PENDING" && remote.checkoutUrl && remote.amountMinor === payableMinor) {
      return NextResponse.redirect(remote.checkoutUrl);
    }
  }

  try {
    const rev = await createRevolutOrder({
      amountMinor: payableMinor,
      currency: "EUR",
      orderNumber: o.orderNumber,
      redirectUrl: `${base}${locale}/checkout/complete?order=${encodeURIComponent(o.orderNumber)}`,
      customerEmail: o.email,
    });
    await setOrderRevolutId(o.orderNumber, rev.id).catch(() => {});
    if (rev.checkoutUrl) return NextResponse.redirect(rev.checkoutUrl);
  } catch (e) {
    console.error("[pay-link]", e instanceof Error ? e.message : e);
  }
  return home;
}
