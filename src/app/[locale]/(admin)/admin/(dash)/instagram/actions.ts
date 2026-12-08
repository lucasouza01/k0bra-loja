"use server";

import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  deleteInstagramPost,
  disconnectInstagram,
  publishInstagramNow,
  saveIgSettings,
  scheduleInstagramFromLink,
} from "@/lib/instagram-post";

const PATH = "/admin/instagram";

async function guard() {
  if (!(await getSession())) throw new Error("Sem sessão — entra outra vez no admin.");
}

export type IgResult =
  | { ok: true; postId: string; scheduledAt: string; photos: number; left: number; duplicateOf: string | null }
  | { ok: false; error: string };

export async function addIgCarouselAction(link: string): Promise<IgResult> {
  try {
    await guard();
    const r = await scheduleInstagramFromLink(String(link ?? "").trim());
    revalidatePath(PATH);
    return {
      ok: true,
      postId: r.postId,
      scheduledAt: r.scheduledAt.toISOString(),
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

export async function igCancelAction(id: string) {
  await guard();
  await prisma.instagramPost.updateMany({ where: { id, status: { in: ["SCHEDULED", "FAILED"] } }, data: { status: "CANCELLED" } });
  revalidatePath(PATH);
}

export async function igRemoveAction(id: string) {
  await guard();
  await deleteInstagramPost(id);
  revalidatePath(PATH);
}

export async function igSaveSettingsAction(form: FormData) {
  await guard();
  await saveIgSettings({ caption: String(form.get("caption") ?? ""), hours: String(form.get("hours") ?? "") });
  revalidatePath(PATH);
}

export async function igDisconnectAction() {
  await guard();
  await disconnectInstagram();
  revalidatePath(PATH);
}
