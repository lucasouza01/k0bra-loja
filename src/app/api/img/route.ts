import { IMG_WIDTHS, RESIZABLE_PREFIX, imgSrc, type ImgWidth } from "@/lib/img";

export const dynamic = "force-dynamic";

const WIDTHS = new Set<number>(IMG_WIDTHS);
const YEAR = "public, max-age=31536000, immutable";

/**
 * `/api/img?w=480&u=<photo url>` — legacy image URL: redirects to the Shopify
 * CDN's own resized version (`?width=480`), kept by the browser and the CDN for
 * a year so no image work runs in the app/Worker. Only the store's own files
 * on the old Shopify CDN are accepted (`RESIZABLE_PREFIX`), only the fixed
 * widths, so this is not an open redirect.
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
  if (
    !WIDTHS.has(w) ||
    src.protocol !== "https:" ||
    src.hostname !== prefix.hostname ||
    !src.pathname.startsWith(prefix.pathname)
  ) {
    return new Response("Bad request", { status: 400 });
  }

  const location = imgSrc(src.toString(), w as ImgWidth);
  return new Response(null, {
    status: 302,
    headers: {
      location,
      "cache-control": YEAR,
      "cdn-cache-control": YEAR,
    },
  });
}
