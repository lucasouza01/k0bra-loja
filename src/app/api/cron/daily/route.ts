import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { runDailyJobs } from "@/lib/automations";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * Daily automations (abandoned-checkout reminders, review requests, win-back,
 * daily report). Triggered by Vercel Cron (see vercel.json), which sends
 * `Authorization: Bearer $CRON_SECRET`. Without CRON_SECRET the endpoint
 * refuses to run, so it can never be triggered anonymously.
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
  const summary = await runDailyJobs();
  return NextResponse.json({ ok: true, summary });
}
