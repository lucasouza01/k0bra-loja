import "server-only";
import { prisma } from "./prisma";
import { SCHEMA_SQL } from "./schema-sql";

/**
 * Apply the schema at runtime, with no build-time DB dependency. Every statement
 * is idempotent (CREATE ... IF NOT EXISTS, ADD COLUMN IF NOT EXISTS, and ADD
 * CONSTRAINT whose "already exists" error is ignored), so this runs safely both
 * on a brand-new database and on one that already has an older version of the
 * schema — additive columns/tables are picked up either way. Cached so it runs
 * once per server instance.
 */
let schemaPromise: Promise<void> | null = null;

export function ensureSchema(): Promise<void> {
  if (!schemaPromise) {
    schemaPromise = (async () => {
      for (const raw of SCHEMA_SQL.split(";")) {
        const stmt = raw.replace(/--.*$/gm, "").trim();
        if (!stmt) continue;
        try {
          await prisma.$executeRawUnsafe(stmt);
        } catch (err) {
          if (/already exists|duplicate/i.test(String(err))) continue; // idempotent
          throw err;
        }
      }
    })().catch((e) => {
      schemaPromise = null; // allow a retry on the next request
      throw e;
    });
  }
  return schemaPromise;
}
