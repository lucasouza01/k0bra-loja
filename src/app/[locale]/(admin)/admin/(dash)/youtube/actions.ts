"use server";

import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/auth";
import { disconnectYouTube, runDueYouTube, saveYtSettings, setShortState } from "@/lib/youtube-post";

const PATH = "/admin/social";

async function guard() {
  if (!(await getSession())) throw new Error("Sem sessão — entra outra vez no admin.");
}

export async function ytDisconnectAction() {
  await guard();
  await disconnectYouTube();
  revalidatePath(PATH);
}

export async function ytSaveSettingsAction(form: FormData) {
  await guard();
  await saveYtSettings({
    auto: form.get("auto") === "on",
    title: String(form.get("title") ?? ""),
    description: String(form.get("description") ?? ""),
  });
  revalidatePath(PATH);
}

/** "Enviar para o YouTube": queue (or re-queue) one Reel and upload now. */
export async function ytSendAction(form: FormData) {
  await guard();
  await setShortState(String(form.get("id") ?? ""), "QUEUED");
  await runDueYouTube();
  revalidatePath(PATH);
}

export async function ytSkipAction(form: FormData) {
  await guard();
  await setShortState(String(form.get("id") ?? ""), "SKIP");
  revalidatePath(PATH);
}

export async function ytRunAction() {
  await guard();
  await runDueYouTube();
  revalidatePath(PATH);
}
