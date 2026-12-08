import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getSession } from "@/lib/auth";
import { connectInstagram } from "@/lib/instagram-post";

export const dynamic = "force-dynamic";

/** Instagram Login redirect (the Redirect URI registered in the Meta app). */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const back = new URL("/admin/instagram", req.url);
  if (!(await getSession())) return NextResponse.redirect(new URL("/admin/login", req.url));
  const jar = await cookies();
  const expected = jar.get("k0bra_ig_state")?.value;
  const state = url.searchParams.get("state");
  const code = url.searchParams.get("code");
  const err = url.searchParams.get("error");
  let target = `${back}?connected=1`;
  if (err) target = `${back}?error=${encodeURIComponent(err)}`;
  else if (!code || !state || state !== expected) target = `${back}?error=state`;
  else {
    try {
      await connectInstagram(code);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      console.error("[instagram-callback]", msg);
      target = `${back}?error=token&detail=${encodeURIComponent(msg.slice(0, 200))}`;
    }
  }
  const res = NextResponse.redirect(target);
  res.cookies.delete("k0bra_ig_state");
  return res;
}
