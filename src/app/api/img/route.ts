import sharp from "sharp";
import { IMG_WIDTHS, RESIZABLE_PREFIX } from "@/lib/img";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const WIDTHS = new Set<number>(IMG_WIDTHS);
const MAX_BYTES = 30 * 1024 * 1024;
const YEAR = "public, max-age=31536000, immutable";

/**
 * `/api/img?w=480&u=<photo url>` — a product photo resized to `w` px wide and
 * re-encoded as WebP, kept by the browser and the CDN for a year (a changed
 * photo has a new URL). Only the store's own files on the old Shopify CDN are
 * accepted (`RESIZABLE_PREFIX`), only the fixed widths, so this is not an open
 * proxy. On any failure it redirects to the original photo.
 */
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const w = Number(sp.get("w"));
  const u = sp.get("u") ?? "";
  let src: URL;
  try {
    src = new URL(u);
  } catch {
    return new Response("Bad request", { status: 400 });
  }
  const prefix = new URL(RESIZABLE_PREFIX);
  if (!WIDTHS.has(w) || src.protocol !== "https:" || src.hostname !== prefix.hostname || !src.pathname.startsWith(prefix.pathname)) {
    return new Response("Bad request", { status: 400 });
  }

  try {
    // Ask the CDN for a smaller lossless source first (less to download and decode).
    const from = new URL(src);
    from.searchParams.set("width", String(Math.min(2048, w * 2)));
    const res = await fetch(from, { headers: { accept: "image/png,image/jpeg,image/*;q=0.8" }, redirect: "error", signal: AbortSignal.timeout(15000) });
    if (!res.ok) throw new Error(`upstream ${res.status}`);
    const len = Number(res.headers.get("content-length") || 0);
    if (len > MAX_BYTES) throw new Error("too large");
    const input = Buffer.from(await res.arrayBuffer());
    if (input.length > MAX_BYTES) throw new Error("too large");
    const out = await sharp(input, { limitInputPixels: 60_000_000 })
      .rotate()
      .resize({ width: w, withoutEnlargement: true })
      .webp({ quality: 76, effort: 4 })
      .toBuffer();
    return new Response(new Uint8Array(out), {
      headers: {
        "content-type": "image/webp",
        "content-length": String(out.length),
        "cache-control": YEAR,
        "cdn-cache-control": YEAR,
        "x-content-type-options": "nosniff",
      },
    });
  } catch {
    return new Response(null, { status: 302, headers: { location: u, "cache-control": "public, max-age=300" } });
  }
}
