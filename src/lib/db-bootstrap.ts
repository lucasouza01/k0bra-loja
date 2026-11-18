import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { SCHEMA_SQL } from "./schema-sql";

/**
 * Apply the schema at runtime, with no build-time DB dependency. Every statement
 * is idempotent (CREATE ... IF NOT EXISTS, ADD COLUMN IF NOT EXISTS, and ADD
 * CONSTRAINT whose "already exists" error is ignored), so this runs safely both
 * on a brand-new database and on one that already has an older version of the
 * schema — additive columns/tables are picked up either way. Cached so it runs
 * once per server instance.
 *
 * Resilience: a single statement that fails with a *SQL* error (e.g. already
 * applied, or not applicable on this DB) is logged and skipped so it can never
 * take the whole app down — the remaining additive statements still run. Only a
 * *connection* failure aborts and resets the cache so the next request retries.
 */
let schemaPromise: Promise<void> | null = null;

function isConnectionError(err: unknown): boolean {
  if (err instanceof Prisma.PrismaClientInitializationError) return true;
  return /can't reach database|connection (refused|reset|closed|terminated)|ECONNREFUSED|ETIMEDOUT|server has gone away/i.test(
    String(err),
  );
}

export function ensureSchema(): Promise<void> {
  if (!schemaPromise) {
    schemaPromise = (async () => {
      for (const raw of SCHEMA_SQL.split(";")) {
        const stmt = raw.replace(/--.*$/gm, "").trim();
        if (!stmt) continue;
        try {
          await prisma.$executeRawUnsafe(stmt);
        } catch (err) {
          if (/already exists|duplicate/i.test(String(err))) continue; // idempotent, expected
          if (isConnectionError(err)) throw err; // DB unreachable — abort & retry later
          // Any other per-statement SQL error: log and keep going so one bad
          // statement never breaks the whole app.
          console.error("[ensureSchema] statement skipped:", String(err).slice(0, 200));
        }
      }
    })().catch((e) => {
      schemaPromise = null; // allow a retry on the next request
      throw e;
    });
  }
  return schemaPromise;
}
