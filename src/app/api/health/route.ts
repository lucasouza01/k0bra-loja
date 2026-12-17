import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureSchema } from "@/lib/db-bootstrap";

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

  // Cloudflare Workers: the database comes from the HYPERDRIVE binding.
  const cf = (globalThis as Record<symbol, { env?: { HYPERDRIVE?: unknown } } | undefined>)[
    Symbol.for("__cloudflare-context__")
  ];
  const hyperdrive = Boolean(cf?.env?.HYPERDRIVE);

  const report: Record<string, unknown> = {
    envVars: {
      // Which DB connection variables exist (names only).
      databaseUrlVariablesFound: dbUrlVarNames,
      hyperdrive,
      hasAnyDatabaseUrl: dbUrlVarNames.length > 0 || hyperdrive,
      // Admin / auth: booleans only.
      AUTH_SECRET: Boolean(env.AUTH_SECRET),
      ADMIN_EMAIL: Boolean(env.ADMIN_EMAIL),
      ADMIN_PASSWORD: Boolean(env.ADMIN_PASSWORD),
    },
  };

  report.envVars = {
    ...(report.envVars as Record<string, unknown>),
    RESEND_API_KEY: Boolean(env.RESEND_API_KEY),
    EMAIL_FROM: Boolean(env.EMAIL_FROM),
    SITE_URL: Boolean(env.SITE_URL || env.NEXT_PUBLIC_SITE_URL),
    CRON_SECRET: Boolean(env.CRON_SECRET),
    // Payments (Revolut). Keys are booleans; REVOLUT_ENV is shown (not secret).
    REVOLUT_SECRET_KEY: Boolean(env.REVOLUT_SECRET_KEY),
    REVOLUT_WEBHOOK_SECRET: Boolean(env.REVOLUT_WEBHOOK_SECRET),
    REVOLUT_ENV: env.REVOLUT_ENV || "(unset → sandbox)",
    // Advertising pixels (public ids; loaded only after cookie consent).
    META_PIXEL: Boolean(env.NEXT_PUBLIC_META_PIXEL_ID),
    GA_ID: Boolean(env.NEXT_PUBLIC_GA_ID),
    GOOGLE_ADS_ID: Boolean(env.NEXT_PUBLIC_GOOGLE_ADS_ID),
    TIKTOK_PIXEL: Boolean(env.NEXT_PUBLIC_TIKTOK_PIXEL_ID),
  };
  report.node = process.version;

  // Try an actual DB round-trip.
  try {
    await prisma.$queryRaw`SELECT 1`;
    report.database = { connected: true };

    // Run the runtime schema bootstrap and report whether it threw.
    try {
      await ensureSchema();
      (report.database as Record<string, unknown>).schema = { applied: true };
    } catch (e) {
      (report.database as Record<string, unknown>).schema = { applied: false, error: redact(String(e)).slice(0, 400) };
    }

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

    // Read one order the way the pages do — this surfaces a missing-column error.
    try {
      await prisma.order.findFirst({ select: { id: true, locale: true, stockDeducted: true, paidAt: true } });
      (report.database as Record<string, unknown>).orderRead = { ok: true };
    } catch (e) {
      (report.database as Record<string, unknown>).orderRead = { ok: false, error: redact(String(e)).slice(0, 400) };
    }
  } catch (e) {
    report.database = {
      connected: false,
      error: redact(String(e)).slice(0, 400),
      hint: dbUrlVarNames.length || hyperdrive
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
