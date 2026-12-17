import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { CRON_SEEN_KEY, runDueTikTokPosts } from "@/lib/tiktok-post";
import { runDueInstagramPosts } from "@/lib/instagram-post";
import { runDueYouTube } from "@/lib/youtube-post";
import { runPaymentRemindersIfDue } from "@/lib/automations";
import { resignBlobLinksIfNeeded } from "@/lib/blob-resign";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * Publish due TikTok and Instagram posts and upload queued YouTube Shorts (one clock for all). Call every ~5 min from an external scheduler (e.g.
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
  // So the admin can show "clock on" (the scheduler is really being called).
  const now = String(Date.now());
  await prisma.setting
    .upsert({ where: { key: CRON_SEEN_KEY }, create: { key: CRON_SEEN_KEY, value: now }, update: { value: now } })
    .catch(() => {});
  // Re-sign stored private-photo links after an AUTH_SECRET change (one query otherwise).
  const resigned = await resignBlobLinksIfNeeded().catch((e) => {
    console.error("[resign]", e);
    return 0;
  });
  const [result, instagram, youtube] = await Promise.all([
    runDueTikTokPosts(),
    runDueInstagramPosts(),
    runDueYouTube(),
    runPaymentRemindersIfDue(), // unpaid-checkout reminders (own 10-min throttle)
  ]);
  return NextResponse.json({ ok: true, ...result, instagram, youtube, resigned });
}
