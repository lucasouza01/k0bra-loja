import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const STARTED = new Date().toISOString();

const CLOUDFLARE_CONTEXT = Symbol.for("__cloudflare-context__");

/**
 * Which commit is running and where (no secrets). The self-hosted release
 * script (deploy/server/release.sh) waits for this to show the new commit.
 */
export function GET() {
  const sha = process.env.GIT_SHA || process.env.VERCEL_GIT_COMMIT_SHA || null;
  const isCloudflare = typeof (globalThis as Record<symbol, unknown>)[CLOUDFLARE_CONTEXT] !== "undefined";
  const host = isCloudflare
    ? "cloudflare"
    : process.env.VERCEL
      ? "vercel"
      : process.env.K_SERVICE
        ? "cloudrun"
        : "server";
  const build = process.env.K0BRA_BUILD_ID || null;
  return NextResponse.json(
    { ok: true, sha, host, revision: process.env.K_REVISION ?? null, build, startedAt: STARTED },
    { headers: { "cache-control": "no-store" } },
  );
}
