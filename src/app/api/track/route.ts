import { NextResponse } from "next/server";
import { recordEvent } from "@/lib/analytics-events";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Public, first-party analytics ingestion. Accepts a small JSON event from the
 * storefront tracker (sent via navigator.sendBeacon). Never returns an error to
 * the client and never blocks the page — analytics must not affect the store.
 */
export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    // Country is added from the edge header, not trusted from the client.
    const country = req.headers.get("x-vercel-ip-country") || undefined;
    await recordEvent({ ...body, country });
  } catch {
    /* swallow — best-effort */
  }
  return new NextResponse(null, { status: 204 });
}
