import { NextResponse } from "next/server";
import { runDueTikTokPosts } from "@/lib/tiktok-post";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * Publish due TikTok posts. Call every ~5 min from an external scheduler (e.g.
 * cron-job.org) with ?key=<CRON_SECRET> or "Authorization: Bearer <CRON_SECRET>".
 * Admin/storefront visits also trigger it (throttled), so this only adds
 * punctuality.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const url = new URL(req.url);
  const auth = req.headers.get("authorization");
  if (!secret || (url.searchParams.get("key") !== secret && auth !== `Bearer ${secret}`)) {
    return NextResponse.json({ error: "unauthorised" }, { status: 401 });
  }
  const result = await runDueTikTokPosts();
  return NextResponse.json({ ok: true, ...result });
}
