export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Media hosts the TikTok tool may stream from — never an open proxy. */
const ALLOWED = [/\.tiktokcdn(-[a-z]+)?\.com$/, /\.tikwm\.com$/, /^tikwm\.com$/, /\.ibytedtos\.com$/, /\.byteimg\.com$/, /\.muscdn\.com$/];

/** Streams one image/video of a TikTok post same-origin, so the page can save it. */
export async function GET(req: Request) {
  let target: URL;
  try {
    target = new URL(new URL(req.url).searchParams.get("u") ?? "");
  } catch {
    return new Response("bad url", { status: 400 });
  }
  if (target.protocol !== "https:" || !ALLOWED.some((re) => re.test(target.hostname))) {
    return new Response("host not allowed", { status: 403 });
  }
  const upstream = await fetch(target, {
    headers: { "User-Agent": "Mozilla/5.0", Referer: "https://www.tiktok.com/" },
    cache: "no-store",
  }).catch(() => null);
  if (!upstream?.ok || !upstream.body) return new Response("upstream failed", { status: 502 });
  const type = upstream.headers.get("content-type") ?? "application/octet-stream";
  if (!/^(image|video)\//.test(type)) return new Response("not media", { status: 415 });
  return new Response(upstream.body, {
    headers: { "Content-Type": type, "Cache-Control": "private, max-age=3600" },
  });
}
