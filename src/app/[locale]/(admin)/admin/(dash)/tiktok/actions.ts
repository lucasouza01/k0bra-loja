"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { del } from "@vercel/blob";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ensureSchema } from "@/lib/db-bootstrap";
import { disconnectAccount, runDueTikTokPosts, sendToDraftsNow } from "@/lib/tiktok-post";
import {
  deleteCover,
  deleteSlides,
  firstTikTokPhoto,
  lisbonWall,
  nextSlot,
  parseTtHours,
  saveCarouselSettings,
  scheduleCarouselFromLink,
  asImportOptions,
  saveImportPrefs,
  saveCaptionChips,
  type ImportOptions,
} from "@/lib/tiktok-carousel";

const PATH = "/admin/social";
const HERE = `${PATH}?tab=tiktok`;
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
  redirect(HERE);
}

export async function cancelTikTokPostAction(id: string) {
  if (!(await getSession())) redirect("/admin/login");
  await prisma.tikTokPost.updateMany({ where: { id, status: "SCHEDULED" }, data: { status: "CANCELLED" } });
  revalidatePath(PATH);
  redirect(HERE);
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
  redirect(HERE);
}

/** Check the queue now (publishes what's due, refreshes processing statuses). */
export async function refreshQueueAction() {
  if (!(await getSession())) redirect("/admin/login");
  await runDueTikTokPosts();
  revalidatePath(PATH);
  redirect(HERE);
}

export async function disconnectTikTokAction() {
  if (!(await getSession())) redirect("/admin/login");
  await disconnectAccount();
  revalidatePath(PATH);
  redirect(HERE);
}

/** Move a scheduled post to another time ("" = the next free slot). */
/** New time for a post (`wall` = "YYYY-MM-DDTHH:mm" Lisbon; "" = next free slot). Downloaded/marked posts keep their status. */
export async function reschedulePostAction(id: string, wall: string): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!(await getSession())) return { ok: false, error: "Sem sessão." };
  const when = wall ? lisbonWall(wall) : await nextSlot(Date.now(), id);
  if (!when) return { ok: false, error: "Escolhe uma data e hora válidas." };
  const a = await prisma.tikTokPost.updateMany({
    where: { id, status: { in: ["SCHEDULED", "EXPORTED", "BOOKED"] } },
    data: { scheduledAt: when, attempts: 0 },
  });
  const b = await prisma.tikTokPost.updateMany({
    where: { id, status: "FAILED" },
    data: { scheduledAt: when, status: "SCHEDULED", attempts: 0, error: null },
  });
  if (a.count + b.count === 0) return { ok: false, error: "Este post já não pode mudar de hora." };
  revalidatePath(PATH);
  return { ok: true };
}

// ------------------------------------------------------------ carousel autopilot

export async function saveCarouselSettingsAction(formData: FormData) {
  if (!(await getSession())) redirect("/admin/login");
  const privacy = String(formData.get("privacy") ?? "");
  await saveCarouselSettings({
    caption: String(formData.get("caption") ?? "").replace(/\r\n/g, "\n").trim(),
    privacy: PRIVACY.includes(privacy) ? privacy : "",
    allowComment: formData.get("allowComment") === "on",
    autoMusic: formData.get("autoMusic") === "on",
    mode: formData.get("mode") === "manual" ? "manual" : "inbox",
    hours: parseTtHours(String(formData.get("hours") ?? "")),
  });
  revalidatePath(PATH);
  redirect(`${HERE}&saved=1`);
}

export type CarouselResult =
  | { ok: true; postId: string; scheduledAt: string; photos: number; duplicateOf: string | null }
  | { ok: false; error: string };

/** Paste a TikTok carousel link → stored, shuffled, cover first, scheduled. */
/** The paste box opens on the last choice (TikTok Studio slot vs straight to TikTok). */
const PASTE_TARGET_KEY = "tt.pasteTarget";
async function rememberTarget(v: "drafts" | "schedule") {
  await prisma.setting.upsert({ where: { key: PASTE_TARGET_KEY }, create: { key: PASTE_TARGET_KEY, value: v }, update: { value: v } });
}

/** "Mudar" on a caption chip: save the texts the Copiar buttons copy. */
export async function saveCaptionChipsAction(texts: string[]) {
  if (!(await getSession())) return;
  await saveCaptionChips(Array.isArray(texts) ? texts.map(String) : []);
  revalidatePath(PATH);
}

/** "Enviar para o TikTok" on a queued carousel: straight to the TikTok inbox/drafts; the owner publishes it in the app. */
export async function sendPostToTikTokAction(id: string): Promise<{ ok: true; arrived: boolean } | { ok: false; error: string }> {
  if (!(await getSession())) return { ok: false, error: "Sem sessão — entra outra vez no admin." };
  try {
    const state = await sendToDraftsNow(id);
    revalidatePath(PATH);
    return { ok: true, arrived: state === "inbox" };
  } catch (e) {
    revalidatePath(PATH);
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

/** The link of the carousel's 1st photo, for the browser to make the text cover from. */
export async function firstPhotoAction(link: string): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  if (!(await getSession())) return { ok: false, error: "Sem sessão — entra outra vez no admin." };
  try {
    return { ok: true, url: await firstTikTokPhoto(String(link ?? "").trim()) };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

export async function addCarouselAction(link: string, options?: ImportOptions, textCoverId?: string): Promise<CarouselResult> {
  if (!(await getSession())) return { ok: false, error: "Sem sessão — entra outra vez no admin." };
  try {
    const how = asImportOptions(options);
    await saveImportPrefs("tt", how);
    const r = await scheduleCarouselFromLink(String(link ?? "").trim(), { ...how, textCoverId });
    await rememberTarget("schedule");
    revalidatePath(PATH);
    return {
      ok: true,
      postId: r.postId,
      scheduledAt: r.scheduledAt.toISOString(),
      photos: r.photos,
      duplicateOf: r.duplicateOf?.toISOString() ?? null,
    };
  } catch (e) {
    if (textCoverId) await deleteSlides([textCoverId]).catch(() => {});
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

/** "Anular": take back a carousel that was just scheduled (and its photos). */
export async function undoCarouselAction(id: string): Promise<{ ok: boolean }> {
  if (!(await getSession())) return { ok: false };
  const p = await prisma.tikTokPost.findUnique({ where: { id } });
  if (!p || p.status !== "SCHEDULED") return { ok: false };
  await deleteSlides(p.photoIds ?? []);
  await prisma.tikTokPost.delete({ where: { id } });
  revalidatePath(PATH);
  return { ok: true };
}

export async function deleteCoverAction(id: string) {
  if (!(await getSession())) redirect("/admin/login");
  await deleteCover(id);
  revalidatePath(PATH);
  redirect(`${HERE}&settings=1#covers`);
}

/** After "Descarregar pronto": mark carousels as handed to another app (kept for 3 days, then photos cleaned). */
export async function markExportedAction(ids: string[]): Promise<{ ok: boolean }> {
  if (!(await getSession())) return { ok: false };
  await prisma.tikTokPost.updateMany({
    where: { id: { in: ids.slice(0, 200) }, kind: "photo", status: "SCHEDULED" },
    data: { status: "EXPORTED", postedAt: new Date() },
  });
  revalidatePath(PATH);
  return { ok: true };
}

/** "Marcar como agendado" (scheduled by the owner in TikTok Studio) → BOOKED; `false` undoes it (→ EXPORTED). */
export async function markBookedAction(id: string, booked: boolean) {
  if (!(await getSession())) redirect("/admin/login");
  if (booked) {
    await prisma.tikTokPost.updateMany({ where: { id, kind: "photo", status: "SCHEDULED" }, data: { status: "BOOKED", postedAt: new Date() } });
    await prisma.tikTokPost.updateMany({ where: { id, kind: "photo", status: "EXPORTED" }, data: { status: "BOOKED" } });
  } else {
    await prisma.tikTokPost.updateMany({ where: { id, status: "BOOKED" }, data: { status: "EXPORTED" } });
  }
  revalidatePath(PATH);
}

export type DraftResult =
  | { ok: true; postId: string; photos: number; arrived: boolean; duplicateOf: string | null }
  | { ok: false; error: string };

/** "Rascunhos já": link → final carousel (cover + shuffled photos + caption) → straight to the TikTok inbox. */
export async function sendDraftAction(link: string, options?: ImportOptions, textCoverId?: string): Promise<DraftResult> {
  if (!(await getSession())) return { ok: false, error: "Sem sessão — entra outra vez no admin." };
  try {
    const how = asImportOptions(options);
    await saveImportPrefs("tt", how);
    let r;
    try {
      r = await scheduleCarouselFromLink(String(link ?? "").trim(), { ...how, now: true, textCoverId });
    } catch (e) {
      if (textCoverId) await deleteSlides([textCoverId]).catch(() => {});
      throw e;
    }
    await rememberTarget("drafts");
    const state = await sendToDraftsNow(r.postId);
    revalidatePath(PATH);
    return { ok: true, postId: r.postId, photos: r.photos, arrived: state === "inbox", duplicateOf: r.duplicateOf?.toISOString() ?? null };
  } catch (e) {
    revalidatePath(PATH);
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}
