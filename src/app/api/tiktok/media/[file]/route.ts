import sharp from "sharp";
import { prisma } from "@/lib/prisma";
import { ensureSchema } from "@/lib/db-bootstrap";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Widths the admin asks for (thumbnails / photo viewer). Anything else → the original. */
const THUMB_WIDTHS = new Set([160, 240, 480, 720]);

/**
 * Images for TikTok photo posts, served from the verified domain because
 * TikTok's PULL_FROM_URL only fetches from a verified URL prefix. Public by
 * necessity (TikTok fetches them), addressed by an unguessable id.
 *
 * `?w=240` (admin lists only) returns a small JPEG that the CDN keeps for a
 * year, so the queue doesn't pull every full photo out of the database. The
 * original (no `?w`) is never CDN-cached: its bytes can be re-fitted in place
 * before a TikTok publish.
 */
export async function GET(req: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const id = file.replace(/\.(jpe?g|webp|png|gif)$/i, "");
  if (!/^[a-z0-9]{20,40}$/i.test(id)) return new Response("Not found", { status: 404 });
  const w = Number(new URL(req.url).searchParams.get("w"));
  await ensureSchema();
  const m = await prisma.tikTokMedia.findUnique({ where: { id }, select: { data: true, mime: true, size: true } });
  if (!m) return new Response("Not found", { status: 404 });

  if (THUMB_WIDTHS.has(w)) {
    try {
      const out = await sharp(Buffer.from(m.data))
        .rotate()
        .resize({ width: w, height: w * 2, fit: "inside", withoutEnlargement: true })
        .jpeg({ quality: 72, mozjpeg: true })
        .toBuffer();
      return new Response(new Uint8Array(out), {
        headers: {
          "content-type": "image/jpeg",
          "content-length": String(out.length),
          "cache-control": "public, max-age=31536000, immutable",
          "cdn-cache-control": "public, max-age=31536000, immutable",
          "x-robots-tag": "noindex",
        },
      });
    } catch {
      /* fall through to the original */
    }
  }

  return new Response(Buffer.from(m.data), {
    headers: {
      "content-type": m.mime,
      "content-length": String(m.size || m.data.length),
      "cache-control": "public, max-age=86400, immutable",
      "x-robots-tag": "noindex",
    },
  });
}
