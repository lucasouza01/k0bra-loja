import { getSession } from "@/lib/auth";
import { isTikTokCdnUrl } from "@/lib/tiktok";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_BYTES = 25 * 1024 * 1024;

/**
 * Admin-only image proxy for the TikTok Saver. TikTok's CDN doesn't send CORS
 * headers, so the browser can't turn its images into files to share or zip.
 * Only TikTok CDN hosts are accepted (also on every redirect hop), so this is
 * not an open proxy.
 */
export async function GET(req: Request) {
  if (!(await getSession())) return new Response("Unauthorized", { status: 401 });

  const raw = new URL(req.url).searchParams.get("u") ?? "";
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return new Response("Bad image URL", { status: 400 });
  }
  if (!isTikTokCdnUrl(url)) return new Response("Only TikTok image links are allowed", { status: 400 });

  try {
    let res: Response | null = null;
    for (let hop = 0; hop < 4; hop++) {
      res = await fetch(url, {
        redirect: "manual",
        cache: "no-store",
        signal: AbortSignal.timeout(15_000),
        headers: {
          referer: "https://www.tiktok.com/",
          "user-agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
          accept: "image/jpeg,image/png,image/webp,image/*;q=0.8",
        },
      });
      if (res.status < 300 || res.status >= 400) break;
      const next = new URL(res.headers.get("location") ?? "", url);
      if (!isTikTokCdnUrl(next)) return new Response("Redirected outside TikTok", { status: 502 });
      url = next;
    }
    if (!res || !res.ok) {
      return new Response("TikTok didn't return the image (the link may have expired — look the post up again).", {
        status: 502,
      });
    }
    const type = res.headers.get("content-type") ?? "image/jpeg";
    if (!type.startsWith("image/")) return new Response("Not an image", { status: 502 });
    const len = Number(res.headers.get("content-length") ?? 0);
    if (len > MAX_BYTES) return new Response("Image too large", { status: 413 });

    const body = await res.arrayBuffer();
    if (body.byteLength > MAX_BYTES) return new Response("Image too large", { status: 413 });
    return new Response(body, {
      headers: {
        "content-type": type,
        "cache-control": "private, max-age=3600",
      },
    });
  } catch {
    return new Response("Couldn't download the image from TikTok.", { status: 502 });
  }
}
