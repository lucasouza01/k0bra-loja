import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Owner's personal tool (/tools/tiktok.html, unlisted): resolves a TikTok post
 * link to its media. The lookup runs server-side through tikwm.com, so the
 * browser never hits a cross-origin block. Not part of the storefront.
 */
export async function GET(req: Request) {
  const link = new URL(req.url).searchParams.get("url")?.trim() ?? "";
  if (!/^https?:\/\/([a-z0-9-]+\.)*tiktok\.com\//i.test(link)) {
    return NextResponse.json({ error: "invalid_link" }, { status: 400 });
  }
  try {
    const res = await fetch(`https://www.tikwm.com/api/?hd=1&url=${encodeURIComponent(link)}`, {
      headers: { "User-Agent": "Mozilla/5.0", Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
    const json = await res.json();
    const d = json?.data;
    if (json?.code !== 0 || !d) {
      return NextResponse.json({ error: json?.msg || "not_found" }, { status: 404 });
    }
    const abs = (u?: string) => (u ? (u.startsWith("/") ? `https://www.tikwm.com${u}` : u) : undefined);
    return NextResponse.json({
      id: String(d.id ?? ""),
      title: String(d.title ?? ""),
      author: d.author?.unique_id ? String(d.author.unique_id) : "",
      images: Array.isArray(d.images) ? d.images.map(abs) : [],
      video: abs(d.hdplay || d.play),
      cover: abs(d.cover),
    });
  } catch {
    return NextResponse.json({ error: "upstream_unavailable" }, { status: 502 });
  }
}
