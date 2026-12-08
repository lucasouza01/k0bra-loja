import { NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { getSession } from "@/lib/auth";
import { igAuthorizeUrl, instagramConfigured } from "@/lib/instagram-post";

export const dynamic = "force-dynamic";

/** Admin → "Ligar conta do Instagram": start Instagram Login (state in a short-lived cookie). */
export async function GET(req: Request) {
  const back = new URL("/admin/instagram", req.url);
  if (!(await getSession())) return NextResponse.redirect(new URL("/admin/login", req.url));
  if (!instagramConfigured()) return NextResponse.redirect(`${back}?error=config`);
  const state = randomBytes(16).toString("hex");
  const res = NextResponse.redirect(igAuthorizeUrl(state));
  res.cookies.set("k0bra_ig_state", state, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 600 });
  return res;
}
