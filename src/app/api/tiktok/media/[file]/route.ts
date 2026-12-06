import { prisma } from "@/lib/prisma";
import { ensureSchema } from "@/lib/db-bootstrap";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Images for TikTok photo posts, served from the verified domain because
 * TikTok's PULL_FROM_URL only fetches from a verified URL prefix. Public by
 * necessity (TikTok fetches them), addressed by an unguessable id.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const id = file.replace(/\.(jpe?g|webp|png)$/i, "");
  if (!/^[a-z0-9]{20,40}$/i.test(id)) return new Response("Not found", { status: 404 });
  await ensureSchema();
  const m = await prisma.tikTokMedia.findUnique({ where: { id }, select: { data: true, mime: true, size: true } });
  if (!m) return new Response("Not found", { status: 404 });
  return new Response(Buffer.from(m.data), {
    headers: {
      "content-type": m.mime,
      "content-length": String(m.size || m.data.length),
      "cache-control": "public, max-age=86400, immutable",
      "x-robots-tag": "noindex",
    },
  });
}
