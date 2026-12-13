import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { topUpPipeline } from "@/lib/discovery";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 300;

/**
 * Daily: the discovery agent tops up the outreach CRM with new football-edit
 * pages when fewer than two days of DMs are waiting. Same CRON_SECRET guard as
 * /api/cron/daily. Without ANTHROPIC_API_KEY it does nothing.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ error: "CRON_SECRET not configured" }, { status: 503 });
  // Header (Vercel Cron) or ?key= (cron-job.org on other hosts, like /api/cron/tiktok).
  const key = new URL(req.url).searchParams.get("key");
  const given = Buffer.from(key ? `Bearer ${key}` : (req.headers.get("authorization") ?? ""));
  const expected = Buffer.from(`Bearer ${secret}`);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  return NextResponse.json(await topUpPipeline());
}
