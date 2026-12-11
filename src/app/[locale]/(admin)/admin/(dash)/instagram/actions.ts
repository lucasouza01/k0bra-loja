"use server";

import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/auth";
import { getSettings, setSettings } from "@/lib/settings";
import { asImportOptions, lisbonWall, saveImportPrefs, type ImportOptions } from "@/lib/tiktok-carousel";
import {
  addReelFromTikTok,
  addUploadedReel,
  cancelInstagramPost,
  deleteInstagramPost,
  disconnectInstagram,
  publishInstagramNow,
  saveIgSettings,
  scheduleInstagramFromLink,
  setCarouselCover,
  setPostCaption,
  setReelCoverOffset,
  setReelMode,
  setIgBooked,
  rescheduleIgPost,
  runDueInstagramPosts,
  type IgMode,
} from "@/lib/instagram-post";

const PATH = "/admin/social";

async function guard() {
  if (!(await getSession())) throw new Error("Sem sessão — entra outra vez no admin.");
}

export type IgResult =
  | { ok: true; postId: string; scheduledAt: string; mode: IgMode; photos: number; left: number; duplicateOf: string | null }
  | { ok: false; error: string };

export async function addIgCarouselAction(link: string, options?: ImportOptions, coverId?: string | null): Promise<IgResult> {
  try {
    await guard();
    const how = asImportOptions(options);
    await saveImportPrefs("ig", how);
    const r = await scheduleInstagramFromLink(String(link ?? "").trim(), how, typeof coverId === "string" ? coverId : null);
    revalidatePath(PATH);
    return {
      ok: true,
      postId: r.postId,
      scheduledAt: r.scheduledAt.toISOString(),
      mode: r.mode,
      photos: r.photos,
      left: r.left,
      duplicateOf: r.duplicateOf?.toISOString() ?? null,
    };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

export async function undoIgCarouselAction(id: string): Promise<{ ok: boolean }> {
  await guard();
  await deleteInstagramPost(id);
  revalidatePath(PATH);
  return { ok: true };
}

export async function igPublishNowAction(id: string) {
  await guard();
  await publishInstagramNow(id);
  revalidatePath(PATH);
}

/** "Verificar agora": run the due Instagram posts at once (same as the clock). */
export async function igRefreshAction() {
  await guard();
  await runDueInstagramPosts();
  revalidatePath(PATH);
}

export async function igCancelAction(id: string) {
  await guard();
  await cancelInstagramPost(id);
  revalidatePath(PATH);
}

export async function igRemoveAction(id: string) {
  await guard();
  await deleteInstagramPost(id);
  revalidatePath(PATH);
}

export async function igSaveSettingsAction(form: FormData) {
  await guard();
  await saveIgSettings({
    caption: String(form.get("caption") ?? ""),
    reelCaption: String(form.get("reelCaption") ?? ""),
    carouselHours: String(form.get("carouselHours") ?? ""),
    reelHours: String(form.get("reelHours") ?? ""),
    tiktokHandle: String(form.get("tiktokHandle") ?? ""),
    via: form.has("via") ? String(form.get("via")) : undefined,
  });
  revalidatePath(PATH);
}

export async function igDisconnectAction() {
  await guard();
  await disconnectInstagram();
  revalidatePath(PATH);
}

// ------------------------------------------------------------ reels

export type ReelResult =
  | {
      ok: true;
      postId: string;
      scheduledAt: string;
      mode: IgMode;
      vertical: boolean | null;
      duplicateOf: string | null;
      otherAuthor?: string | null;
    }
  | { ok: false; error: string };

const asMode = (m: unknown): IgMode => (m === "app" ? "app" : "auto");

export async function addUploadedReelAction(v: {
  videoUrl: string;
  mode: string;
  width?: number | null;
  height?: number | null;
}): Promise<ReelResult> {
  try {
    await guard();
    const r = await addUploadedReel({ videoUrl: String(v.videoUrl), mode: asMode(v.mode), width: v.width, height: v.height });
    revalidatePath(PATH);
    return { ok: true, postId: r.postId, scheduledAt: r.scheduledAt.toISOString(), mode: r.mode, vertical: r.vertical, duplicateOf: null };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

export async function addTikTokReelAction(link: string, mode: string): Promise<ReelResult> {
  try {
    await guard();
    const r = await addReelFromTikTok(String(link ?? "").trim(), asMode(mode));
    revalidatePath(PATH);
    return {
      ok: true,
      postId: r.postId,
      scheduledAt: r.scheduledAt.toISOString(),
      mode: r.mode,
      vertical: r.vertical,
      duplicateOf: r.duplicateOf?.toISOString() ?? null,
      otherAuthor: r.otherAuthor,
    };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

export async function setCoverOffsetAction(id: string, ms: number) {
  await guard();
  await setReelCoverOffset(id, Number(ms) || 0);
  revalidatePath(PATH);
}

export async function setCaptionAction(id: string, form: FormData) {
  await guard();
  await setPostCaption(id, String(form.get("caption") ?? ""));
  revalidatePath(PATH);
}

export async function setModeAction(id: string, mode: string) {
  await guard();
  await setReelMode(id, asMode(mode));
  revalidatePath(PATH);
}

/** "Mudar hora" (`wall` = "YYYY-MM-DDTHH:mm" Lisbon; "" = next free slot). */
export async function igRescheduleAction(id: string, wall: string): Promise<{ ok: true } | { ok: false; error: string }> {
  await guard();
  const when = wall ? lisbonWall(wall) : null;
  if (wall && !when) return { ok: false, error: "Escolhe uma data e hora válidas." };
  if (!(await rescheduleIgPost(id, when))) return { ok: false, error: "Este post já não pode mudar de hora." };
  revalidatePath(PATH);
  return { ok: true };
}

/** "Marcar como agendado" / "Desmarcar" for posts the owner schedules outside the store. */
export async function igBookedAction(id: string, booked: boolean) {
  await guard();
  await setIgBooked(id, booked);
  revalidatePath(PATH);
}

// ------------------------------------------------------------ setup wizard

const SETUP_KEY = "ig.setup.done";
const SETUP_STEPS = ["pro", "app", "portfolio", "config"];

async function setupDone(): Promise<string[]> {
  const s = await getSettings();
  return (s[SETUP_KEY] ?? "").split(",").filter((k) => SETUP_STEPS.includes(k));
}

export async function igSetupDoneAction(step: string) {
  await guard();
  if (!SETUP_STEPS.includes(step)) return;
  const done = new Set(await setupDone());
  done.add(step);
  await setSettings({ [SETUP_KEY]: [...done].join(",") });
  revalidatePath(PATH);
}

export async function igSetupBackAction(step: string) {
  await guard();
  const done = (await setupDone()).filter((k) => k !== step);
  await setSettings({ [SETUP_KEY]: done.join(",") });
  revalidatePath(PATH);
}

/** "Mudar capa" of a queued carousel: a pool cover or one of its own photos. */
export async function setCarouselCoverAction(postId: string, pick: { poolId: string } | { photoId: string }): Promise<{ ok: boolean; error?: string }> {
  try {
    await guard();
    const p = "poolId" in pick ? { poolId: String(pick.poolId) } : { photoId: String(pick.photoId) };
    await setCarouselCover(String(postId), p);
    revalidatePath(PATH);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}
