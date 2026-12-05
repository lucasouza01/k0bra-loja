import { NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { getSession } from "@/lib/auth";
import { authorizeUrl, tiktokConfigured } from "@/lib/tiktok-post";

export const dynamic = "force-dynamic";

/** Admin → "Connect TikTok account": start TikTok Login (state in a short-lived cookie). */
export async function GET(req: Request) {
  const back = new URL("/admin/tiktok-schedule", req.url);
  if (!(await getSession())) return NextResponse.redirect(new URL("/admin/login", req.url));
  if (!tiktokConfigured()) return NextResponse.redirect(`${back}?error=config`);
  const state = randomBytes(16).toString("hex");
  const res = NextResponse.redirect(authorizeUrl(state));
  res.cookies.set("k0bra_tt_state", state, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 600 });
  return res;
}
