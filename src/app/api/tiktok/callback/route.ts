import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getSession } from "@/lib/auth";
import { connectAccount } from "@/lib/tiktok-post";

export const dynamic = "force-dynamic";

/** TikTok Login redirect (Redirect URI registered in the TikTok developer app). */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const back = new URL("/admin/tiktok-schedule", req.url);
  if (!(await getSession())) return NextResponse.redirect(new URL("/admin/login", req.url));
  const jar = await cookies();
  const expected = jar.get("k0bra_tt_state")?.value;
  const state = url.searchParams.get("state");
  const code = url.searchParams.get("code");
  const err = url.searchParams.get("error");
  let target = `${back}?connected=1`;
  if (err) target = `${back}?error=${encodeURIComponent(err)}`;
  else if (!code || !state || state !== expected) target = `${back}?error=state`;
  else {
    try {
      await connectAccount(code);
    } catch (e) {
      console.error("[tiktok-callback]", e instanceof Error ? e.message : e);
      target = `${back}?error=token`;
    }
  }
  const res = NextResponse.redirect(target);
  res.cookies.delete("k0bra_tt_state");
  return res;
}
