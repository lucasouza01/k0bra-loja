import { NextResponse } from "next/server";
import { ensureSchema } from "@/lib/db-bootstrap";
import { markPaidByOrderNumber, markPaidByRevolutId } from "@/lib/automations";
import { getRevolutOrder, verifyRevolutWebhook } from "@/lib/revolut";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Revolut Merchant webhook. Payment is confirmed HERE (server-side), never from
 * the browser redirect. We verify the HMAC signature over the RAW body, then on
 * ORDER_COMPLETED mark the matching PENDING order PAID. As a defence against a
 * spoofed/misconfigured signature, we also re-read the order from Revolut and
 * only mark it paid when Revolut itself reports it completed.
 */
export async function POST(req: Request) {
  const raw = await req.text();
  const signature = req.headers.get("revolut-signature");
  const timestamp = req.headers.get("revolut-request-timestamp");

  if (!verifyRevolutWebhook(raw, signature, timestamp)) {
    return NextResponse.json({ error: "invalid signature" }, { status: 401 });
  }

  let event: { event?: string; order_id?: string };
  try {
    event = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "bad payload" }, { status: 400 });
  }

  if (event.event === "ORDER_COMPLETED" && event.order_id) {
    // Re-check the authoritative state with Revolut before marking paid.
    const remote = await getRevolutOrder(event.order_id);
    if (remote && (remote.state === "COMPLETED" || remote.state === "completed")) {
      await ensureSchema();
      // Marks PAID atomically, then runs the paid automations once (stock
      // deduction, confirmation email, team notification).
      const n = await markPaidByRevolutId(event.order_id);
      // A payment-reminder link may have issued a newer Revolut order for the
      // same checkout; match the older one by our order number instead.
      if (n === 0 && remote.ref) await markPaidByOrderNumber(remote.ref);
    }
  }

  // Always 200 on a verified delivery so Revolut doesn't retry endlessly.
  return NextResponse.json({ received: true });
}
