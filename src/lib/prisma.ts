import { PrismaClient } from "@prisma/client";

/**
 * Find the Postgres connection URL, whatever it is named. Integrations (e.g. the
 * Neon/Vercel integration) may create the variable with a prefix like
 * `KOBRA_DATABASE_URL` or `STORAGE_DATABASE_URL`, so we accept any of those.
 * We prefer a POOLED connection and skip the UNPOOLED one.
 */
function findDatabaseUrl(): string | undefined {
  const env = process.env;

  // 1) Common exact names, in order of preference.
  const preferred = [env.DATABASE_URL, env.POSTGRES_PRISMA_URL, env.POSTGRES_URL].filter(
    (v): v is string => !!v,
  );
  if (preferred.length) return preferred[0];

  // 2) Any *_DATABASE_URL or *_POSTGRES_URL from an integration prefix,
  //    excluding the explicit UNPOOLED/DIRECT variants; prefer a pooled host.
  const keys = Object.keys(env).filter(
    (k) => /(DATABASE_URL|POSTGRES_URL)$/.test(k) && !/(UNPOOLED|NON_POOLING|DIRECT)/.test(k) && env[k],
  );
  if (!keys.length) return undefined;
  const pooled = keys.find((k) => (env[k] ?? "").includes("-pooler"));
  return env[pooled ?? keys[0]];
}

/**
 * Neon's POOLED connections run PgBouncer in transaction mode, which conflicts
 * with Prisma prepared statements, so append `pgbouncer=true` when needed.
 */
function resolveDatabaseUrl(): string | undefined {
  const url = findDatabaseUrl();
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
