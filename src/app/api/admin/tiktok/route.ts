import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { lookupTikTok, TikTokError } from "@/lib/tiktok";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Admin-only: resolve a TikTok post link to its carousel images. */
export async function POST(req: Request) {
  if (!(await getSession())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  let url = "";
  try {
    url = String((await req.json())?.url ?? "").slice(0, 2000);
  } catch {
    /* empty body */
  }
  if (!url.trim()) return NextResponse.json({ error: "Paste a TikTok link first." }, { status: 400 });

  try {
    const post = await lookupTikTok(url);
    return NextResponse.json({
      ...post,
      images: post.images.map((im) => ({
        ...im,
        // Served through our proxy: TikTok's CDN doesn't allow cross-site reads.
        proxy: `/api/admin/tiktok/image?u=${encodeURIComponent(im.url)}`,
      })),
    });
  } catch (e) {
    if (e instanceof TikTokError) return NextResponse.json({ error: e.message }, { status: e.status });
    const timeout = e instanceof Error && e.name === "TimeoutError";
    return NextResponse.json(
      { error: timeout ? "TikTok took too long to answer. Try again." : "Couldn't reach TikTok. Try again." },
      { status: 502 },
    );
  }
}
