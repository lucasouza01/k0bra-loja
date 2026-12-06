"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { del } from "@vercel/blob";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ensureSchema } from "@/lib/db-bootstrap";
import { disconnectAccount, runDueTikTokPosts } from "@/lib/tiktok-post";
import {
  deleteCover,
  deleteSlides,
  saveCarouselSettings,
  scheduleCarouselFromLink,
} from "@/lib/tiktok-carousel";

const PATH = "/admin/tiktok-schedule";
const PRIVACY = ["PUBLIC_TO_EVERYONE", "MUTUAL_FOLLOW_FRIENDS", "FOLLOWER_OF_CREATOR", "SELF_ONLY"];

export type NewTikTokPost = {
  videoUrl: string;
  videoSize: number;
  videoType: string;
  caption: string;
  privacyLevel: string;
  allowComment: boolean;
  allowDuet: boolean;
  allowStitch: boolean;
  brandOrganic: boolean;
  brandContent: boolean;
  scheduledAt: string; // ISO
};

/** Schedule a video (the owner's explicit action). */
export async function scheduleTikTokPostAction(p: NewTikTokPost): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!(await getSession())) return { ok: false, error: "Not authorised." };
  if (!p.videoUrl || !/^https:\/\//.test(p.videoUrl)) return { ok: false, error: "Upload a video first." };
  if (!PRIVACY.includes(p.privacyLevel)) return { ok: false, error: "Choose who can see the video." };
  if (p.brandContent && p.privacyLevel === "SELF_ONLY") {
    return { ok: false, error: "Branded content can't be private (TikTok rule)." };
  }
  const when = new Date(p.scheduledAt);
  if (Number.isNaN(when.getTime())) return { ok: false, error: "Pick a valid date and time." };
  await ensureSchema();
  await prisma.tikTokPost.create({
    data: {
      videoUrl: p.videoUrl,
      videoSize: Math.max(0, Math.round(p.videoSize || 0)),
      videoType: p.videoType || "video/mp4",
      caption: (p.caption ?? "").slice(0, 2200),
      privacyLevel: p.privacyLevel,
      allowComment: !!p.allowComment,
      allowDuet: !!p.allowDuet,
      allowStitch: !!p.allowStitch,
      brandOrganic: !!p.brandOrganic,
      brandContent: !!p.brandContent,
      // In the past (or "now") → it goes out on the next run.
      scheduledAt: when,
    },
  });
  revalidatePath(PATH);
  return { ok: true };
}

/** Publish a scheduled post now (moves its time to now and runs the queue). */
export async function postNowAction(id: string) {
  if (!(await getSession())) redirect("/admin/login");
  await prisma.tikTokPost.updateMany({ where: { id, status: { in: ["SCHEDULED", "FAILED"] } }, data: { scheduledAt: new Date(), status: "SCHEDULED", attempts: 0 } });
  await runDueTikTokPosts();
  revalidatePath(PATH);
  redirect(PATH);
}

export async function cancelTikTokPostAction(id: string) {
  if (!(await getSession())) redirect("/admin/login");
  await prisma.tikTokPost.updateMany({ where: { id, status: "SCHEDULED" }, data: { status: "CANCELLED" } });
  revalidatePath(PATH);
  redirect(PATH);
}

/** Remove a finished/cancelled entry and its uploaded file. */
export async function deleteTikTokPostAction(id: string) {
  if (!(await getSession())) redirect("/admin/login");
  const p = await prisma.tikTokPost.findUnique({ where: { id } });
  if (p && !["UPLOADING", "PROCESSING"].includes(p.status)) {
    await deleteSlides(p.photoIds ?? []);
    try {
      if (p.videoUrl && process.env.BLOB_READ_WRITE_TOKEN) await del(p.videoUrl);
    } catch {
      /* file already gone */
    }
    await prisma.tikTokPost.delete({ where: { id } });
  }
  revalidatePath(PATH);
  redirect(PATH);
}

/** Check the queue now (publishes what's due, refreshes processing statuses). */
export async function refreshQueueAction() {
  if (!(await getSession())) redirect("/admin/login");
  await runDueTikTokPosts();
  revalidatePath(PATH);
  redirect(PATH);
}

export async function disconnectTikTokAction() {
  if (!(await getSession())) redirect("/admin/login");
  await disconnectAccount();
  revalidatePath(PATH);
  redirect(PATH);
}

// ------------------------------------------------------------ carousel autopilot

export async function saveCarouselSettingsAction(formData: FormData) {
  if (!(await getSession())) redirect("/admin/login");
  const privacy = String(formData.get("privacy") ?? "");
  await saveCarouselSettings({
    caption: String(formData.get("caption") ?? "").replace(/\r\n/g, "\n").trim(),
    intervalMin: Number(formData.get("hours") ?? 0) * 60 + Number(formData.get("minutes") ?? 0),
    privacy: PRIVACY.includes(privacy) ? privacy : "",
    allowComment: formData.get("allowComment") === "on",
    autoMusic: formData.get("autoMusic") === "on",
  });
  revalidatePath(PATH);
  redirect(`${PATH}?saved=autopilot`);
}

export type CarouselResult =
  | { ok: true; scheduledAt: string; photos: number; withCover: boolean }
  | { ok: false; error: string };

/** Paste a TikTok carousel link → stored, shuffled, cover first, scheduled. */
export async function addCarouselAction(link: string): Promise<CarouselResult> {
  if (!(await getSession())) return { ok: false, error: "Not authorised." };
  try {
    const r = await scheduleCarouselFromLink(String(link ?? "").trim());
    revalidatePath(PATH);
    return { ok: true, scheduledAt: r.scheduledAt.toISOString(), photos: r.photos, withCover: r.withCover };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

export async function deleteCoverAction(id: string) {
  if (!(await getSession())) redirect("/admin/login");
  await deleteCover(id);
  revalidatePath(PATH);
  redirect(`${PATH}#covers`);
}
