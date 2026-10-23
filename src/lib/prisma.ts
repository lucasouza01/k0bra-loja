import { PrismaClient } from "@prisma/client";

/**
 * Resolve the connection URL. Neon's POOLED connections run PgBouncer in
 * transaction mode, which is incompatible with Prisma's prepared statements —
 * so we append `pgbouncer=true` (disables them) when the host is a Neon pooler
 * and it isn't already set. Non-pooled / local URLs are used unchanged.
 */
function resolveDatabaseUrl(): string | undefined {
  const url = process.env.DATABASE_URL;
  if (!url) return undefined;
  try {
    const u = new URL(url);
    const isNeonPooler = u.hostname.includes("-pooler") || u.hostname.endsWith(".neon.tech");
    if (isNeonPooler && !u.searchParams.has("pgbouncer")) {
      u.searchParams.set("pgbouncer", "true");
      return u.toString();
    }
  } catch {
    /* not a parseable URL — pass through */
  }
  return url;
}

/** Prisma client singleton (avoids exhausting connections in dev / on reload). */
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

const url = resolveDatabaseUrl();
export const prisma =
  globalForPrisma.prisma ?? new PrismaClient(url ? { datasourceUrl: url } : undefined);

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
