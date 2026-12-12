import { NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { getSession } from "@/lib/auth";
import { youtubeConfigured, ytAuthorizeUrl } from "@/lib/youtube-post";

export const dynamic = "force-dynamic";

/** Admin → "Ligar o YouTube": start Google OAuth (state in a short-lived cookie). */
export async function GET(req: Request) {
  const back = new URL("/admin/social?tab=youtube", req.url);
  if (!(await getSession())) return NextResponse.redirect(new URL("/admin/login", req.url));
  if (!youtubeConfigured()) return NextResponse.redirect(`${back}&error=config`);
  const state = randomBytes(16).toString("hex");
  const res = NextResponse.redirect(ytAuthorizeUrl(state));
  res.cookies.set("k0bra_yt_state", state, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 600 });
  return res;
}
