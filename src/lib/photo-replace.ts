import "server-only";
import { prisma } from "./prisma";
import { ensureSchema } from "./db-bootstrap";
import { saveMedia } from "./tiktok-carousel";
import { saveIgPhoto } from "./instagram-post";

/**
 * Swap one carousel photo for an edited copy (the in-admin number remover).
 * A NEW media row is created (the media route is cached as immutable), put in
 * place only if the slot still holds the old id, and the old row is deleted.
 * Index 0 is our cover and is never touched.
 */
export type Net = "tt" | "ig";

/** Statuses whose photos can still change (nothing sent/published yet). */
const EDITABLE: Record<Net, string[]> = {
  tt: ["SCHEDULED", "EXPORTED", "BOOKED", "FAILED", "CLEANING"],
  ig: ["SCHEDULED", "APP", "BOOKED", "FAILED"],
};

const table = (net: Net) => (net === "tt" ? `"TikTokPost"` : `"InstagramPost"`);

/** Relative URLs of a pending carousel's photos (cover first), or null. */
export async function carouselPhotos(net: Net, postId: string): Promise<string[] | null> {
  await ensureSchema();
  const p =
    net === "tt"
      ? await prisma.tikTokPost.findUnique({ where: { id: postId }, select: { kind: true, status: true, photoIds: true } })
      : await prisma.instagramPost.findUnique({ where: { id: postId }, select: { kind: true, status: true, photoIds: true } });
  if (!p || !EDITABLE[net].includes(p.status) || p.kind !== (net === "tt" ? "photo" : "carousel")) return null;
  return p.photoIds;
}

export async function replaceCarouselPhoto(net: Net, postId: string, index: number, oldId: string, jpeg: Buffer): Promise<string> {
  if (!Number.isInteger(index) || index < 1) throw new Error("A capa não se altera.");
  const ids = await carouselPhotos(net, postId);
  if (!ids) throw new Error("Este post já não pode ser alterado.");
  if (ids[index] !== oldId) throw new Error("A foto mudou entretanto — recarrega a página.");
  const newId = net === "tt" ? await saveMedia("slide", jpeg, "image/jpeg") : await saveIgPhoto(jpeg);
  // Postgres arrays are 1-based; swap only if the slot still holds the old id.
  const n = await prisma.$executeRawUnsafe(
    `UPDATE ${table(net)} SET "photoIds"[${index + 1}] = $1, "updatedAt" = NOW() WHERE "id" = $2 AND "photoIds"[${index + 1}] = $3 AND "status" = ANY($4::text[])`,
    newId,
    postId,
    oldId,
    EDITABLE[net],
  );
  if (!n) {
    await prisma.tikTokMedia.deleteMany({ where: { id: newId } });
    throw new Error("Este post já não pode ser alterado.");
  }
  await prisma.tikTokMedia.deleteMany({ where: { id: oldId, kind: net === "tt" ? "slide" : "ig" } });
  return newId;
}
