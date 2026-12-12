import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getSession } from "@/lib/auth";
import { connectYouTube } from "@/lib/youtube-post";

export const dynamic = "force-dynamic";

/** Google OAuth redirect (Authorised redirect URI in the Google Cloud OAuth client). */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const back = new URL("/admin/social?tab=youtube", req.url);
  if (!(await getSession())) return NextResponse.redirect(new URL("/admin/login", req.url));
  const jar = await cookies();
  const expected = jar.get("k0bra_yt_state")?.value;
  const state = url.searchParams.get("state");
  const code = url.searchParams.get("code");
  const err = url.searchParams.get("error");
  let target = `${back}&connected=1`;
  if (err) target = `${back}&error=${encodeURIComponent(err)}`;
  else if (!code || !state || state !== expected) target = `${back}&error=state`;
  else {
    try {
      await connectYouTube(code);
    } catch (e) {
      console.error("[youtube-callback]", e instanceof Error ? e.message : e);
      target = `${back}&error=token`;
    }
  }
  const res = NextResponse.redirect(target);
  res.cookies.delete("k0bra_yt_state");
  return res;
}
