import "server-only";
import sharp from "sharp";
import { prisma } from "@/lib/prisma";
import { ensureSchema } from "@/lib/db-bootstrap";
import { blobViewUrl, putBlob } from "@/lib/blob-access";

/**
 * Store one admin image (review photo, banner, hero…) and return its public
 * URL. Vercel Blob when its key works; otherwise the photo goes in the
 * database (`TikTokMedia` kind "site" — never cleaned up by the social jobs)
 * and is served at /api/tiktok/media/<id>.<ext>. Photos are fitted inside
 * 1600 px as JPEG without metadata; GIFs keep their animation.
 */
const ORIGIN = "https://www.k0bra.store";

export async function saveSiteImage(input: Buffer, mime: string): Promise<string> {
  const gif = mime === "image/gif";
  const svg = mime === "image/svg+xml";
  const data =
    gif || svg
      ? input
      : await sharp(input).rotate().resize(1600, 1600, { fit: "inside", withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer();
  const type = gif ? "image/gif" : svg ? "image/svg+xml" : "image/jpeg";
  const ext = gif ? "gif" : svg ? "svg" : "jpg";

  if (process.env.BLOB_READ_WRITE_TOKEN) {
    try {
      const blob = await putBlob(`products/site-${Date.now()}.${ext}`, data, { addRandomSuffix: true, contentType: type });
      return blobViewUrl(blob.url);
    } catch {
      /* fall back to the database */
    }
  }
  if (svg) throw new Error("SVG só com o Blob ligado. Usa JPG ou PNG.");
  await ensureSchema();
  const m = await prisma.tikTokMedia.create({
    data: { kind: "site", mime: type, data: new Uint8Array(data), size: data.length },
    select: { id: true },
  });
  return `${ORIGIN}/api/tiktok/media/${m.id}.${ext}`;
}
