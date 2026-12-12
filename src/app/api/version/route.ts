import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Which commit is running and where (no secrets). The self-hosted release
 * script (deploy/server/release.sh) waits for this to show the new commit.
 */
export function GET() {
  const sha = process.env.GIT_SHA || process.env.VERCEL_GIT_COMMIT_SHA || null;
  return NextResponse.json(
    { ok: true, sha, host: process.env.VERCEL ? "vercel" : "server" },
    { headers: { "cache-control": "no-store" } },
  );
}
