import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { after } from "next/server";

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

function createClient(connectionString?: string): PrismaClient {
  const adapter = new PrismaPg(connectionString ? { connectionString } : {});
  return new PrismaClient({ adapter });
}

/**
 * Cloudflare Workers (OpenNext) exposes the bindings on a global symbol and a
 * per-request async-local store; both are absent on Vercel / Cloud Run / Node.
 */
const CLOUDFLARE_CONTEXT = Symbol.for("__cloudflare-context__");
const REQUEST_CLIENT = Symbol.for("k0bra.prismaClient");

type CloudflareEnv = {
  HYPERDRIVE?: { connectionString?: string };
  DATABASE_URL?: string;
};

type CloudflareContext = {
  env?: CloudflareEnv;
};

function getCloudflareContext(): CloudflareContext | undefined {
  return (globalThis as Record<symbol, unknown>)[CLOUDFLARE_CONTEXT] as
    | CloudflareContext
    | undefined;
}

function getRequestStore(): Record<symbol, unknown> | undefined {
  return (globalThis as { __openNextAls?: { getStore?: () => Record<symbol, unknown> } })
    .__openNextAls?.getStore?.();
}

/**
 * One Prisma client per request on Workers (Hyperdrive pool), cached on the
 * OpenNext request store and disconnected once the response has been sent.
 * Without a request scope (rare) fall back to a short-lived client.
 */
function workerClient(env: CloudflareEnv): PrismaClient {
  const connectionString =
    env.HYPERDRIVE?.connectionString ?? env.DATABASE_URL ?? resolveDatabaseUrl();
  if (!connectionString) {
    throw new Error("No database connection string (HYPERDRIVE binding or DATABASE_URL)");
  }

  const store = getRequestStore();
  if (!store) return createClient(connectionString);

  let client = store[REQUEST_CLIENT] as PrismaClient | undefined;
  if (!client) {
    client = createClient(connectionString);
    store[REQUEST_CLIENT] = client;
    const created = client;
    try {
      after(async () => {
        await created.$disconnect().catch(() => {});
      });
    } catch {
      /* after() is unavailable outside a request; the isolate cleans up on eviction */
    }
  }
  return client;
}

/** Prisma client singleton (avoids exhausting connections in dev / on reload). */
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function nodeClient(): PrismaClient {
  if (!globalForPrisma.prisma) {
    globalForPrisma.prisma = createClient(resolveDatabaseUrl());
  }
  return globalForPrisma.prisma;
}

function getClient(): PrismaClient {
  const cf = getCloudflareContext();
  return cf?.env ? workerClient(cf.env) : nodeClient();
}

/**
 * Proxy preserves every `prisma.model.…` call site while resolving the actual
 * client per runtime (per-request on Workers, singleton in Node).
 */
export const prisma: PrismaClient = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    const client = getClient();
    const value = Reflect.get(client, prop, client);
    return typeof value === "function" ? value.bind(client) : value;
  },
});
