import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Deployment diagnostic. Visit /api/health to see what (if anything) is
 * misconfigured on the host. It never returns secret VALUES — only which env
 * var NAMES are present (booleans) and a redacted DB error if the connection
 * fails. Safe to leave in; it exposes no products, orders or credentials.
 */

/** Strip any user:password@host credentials out of an error string. */
function redact(message: string): string {
  return message
    .replace(/postgres(?:ql)?:\/\/[^@\s]*@/gi, "postgresql://***:***@")
    .replace(/(password|pwd)=([^&\s"']+)/gi, "$1=***");
}

export async function GET() {
  const env = process.env;

  // Names only — never values.
  const dbUrlVarNames = Object.keys(env).filter((k) =>
    /(DATABASE_URL|POSTGRES_URL|POSTGRES_PRISMA_URL)/.test(k),
  );

  const report: Record<string, unknown> = {
    envVars: {
      // Which DB connection variables exist (names only).
      databaseUrlVariablesFound: dbUrlVarNames,
      hasAnyDatabaseUrl: dbUrlVarNames.length > 0,
      // Admin / auth: booleans only.
      AUTH_SECRET: Boolean(env.AUTH_SECRET),
      ADMIN_EMAIL: Boolean(env.ADMIN_EMAIL),
      ADMIN_PASSWORD: Boolean(env.ADMIN_PASSWORD),
    },
  };

  // Try an actual DB round-trip.
  try {
    await prisma.$queryRaw`SELECT 1`;
    report.database = { connected: true };
    try {
      const products = await prisma.product.count();
      (report.database as Record<string, unknown>).productTable = { exists: true, products };
    } catch (e) {
      (report.database as Record<string, unknown>).productTable = {
        exists: false,
        note: "Tables not created yet — they are created automatically on the first store page load.",
        error: redact(String(e)).slice(0, 300),
      };
    }
  } catch (e) {
    report.database = {
      connected: false,
      error: redact(String(e)).slice(0, 400),
      hint: dbUrlVarNames.length
        ? "A database URL variable exists but the connection failed. Check the value is the POOLED Neon URL and the DB is active."
        : "No DATABASE_URL-style variable is set on this deployment. Add the Neon connection and redeploy.",
    };
  }

  const ok =
    report.envVars &&
    (report.envVars as Record<string, unknown>).hasAnyDatabaseUrl &&
    (report.database as Record<string, unknown>).connected;

  return NextResponse.json({ ok: Boolean(ok), ...report }, { status: ok ? 200 : 503 });
}
