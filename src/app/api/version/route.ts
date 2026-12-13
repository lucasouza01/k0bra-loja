import { readFileSync } from "node:fs";
import { join } from "node:path";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const STARTED = new Date().toISOString();

/**
 * Which commit is running and where (no secrets). The self-hosted release
 * script (deploy/server/release.sh) waits for this to show the new commit.
 */
export function GET() {
  const sha = process.env.GIT_SHA || process.env.VERCEL_GIT_COMMIT_SHA || null;
  const host = process.env.VERCEL ? "vercel" : process.env.K_SERVICE ? "cloudrun" : "server";
  let build: string | null = null;
  try {
    build = readFileSync(join(process.cwd(), ".next", "BUILD_ID"), "utf8").trim();
  } catch {
    /* dev */
  }
  return NextResponse.json(
    { ok: true, sha, host, revision: process.env.K_REVISION ?? null, build, startedAt: STARTED },
    { headers: { "cache-control": "no-store" } },
  );
}
