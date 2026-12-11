"use server";

import { getSession } from "@/lib/auth";
import { linkPhotoBuffers, photoHash, thumbOf } from "@/lib/link-photos";
import { saveSiteImage } from "@/lib/site-image";

type Found = { ok: true; photos: { hash: string; thumb: string }[] } | { ok: false; error: string };

/** The photos behind a TikTok / page link, as small thumbnails to pick from. */
export async function findLinkPhotosAction(link: string): Promise<Found> {
  if (!(await getSession())) return { ok: false, error: "Sessão expirada. Entra de novo." };
  try {
    const bufs = await linkPhotoBuffers(link);
    if (!bufs.length) return { ok: false, error: "Não encontrei fotos nesse link." };
    const photos = await Promise.all(bufs.map(async (b) => ({ hash: photoHash(b), thumb: await thumbOf(b) })));
    return { ok: true, photos };
  } catch (e) {
    return { ok: false, error: e instanceof Error && e.message ? e.message : "Não consegui abrir esse link." };
  }
}

/** Save the picked photo (matched by its hash) to the store's blob storage. */
export async function saveLinkPhotoAction(
  link: string,
  hash: string,
): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  if (!(await getSession())) return { ok: false, error: "Sessão expirada. Entra de novo." };
  try {
    const bufs = await linkPhotoBuffers(link);
    const pick = bufs.find((b) => photoHash(b) === hash);
    if (!pick) return { ok: false, error: "Essa foto já não está no link. Carrega em Buscar fotos outra vez." };
    return { ok: true, url: await saveSiteImage(pick, "image/jpeg") };
  } catch (e) {
    return { ok: false, error: e instanceof Error && e.message ? e.message : "Não consegui guardar a foto." };
  }
}
