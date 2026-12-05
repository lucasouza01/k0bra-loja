import "server-only";
import { REAL_ORDER_WHERE } from "./order-state";
import { scryptSync, randomBytes, timingSafeEqual } from "crypto";
import { prisma } from "./prisma";
import { ensureSchema } from "./db-bootstrap";

/** Public (safe) shape of a user — never exposes the password hash. */
export type PublicUser = { id: string; email: string; name: string };

/** Hash a password as `salt:derivedKey` using scrypt (Node stdlib, no deps). */
function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const dk = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${dk}`;
}

/** Constant-time verification of a password against a stored `salt:hash`. */
function verifyPassword(password: string, stored: string): boolean {
  const [salt, key] = stored.split(":");
  if (!salt || !key) return false;
  const keyBuf = Buffer.from(key, "hex");
  const dk = scryptSync(password, salt, 64);
  return keyBuf.length === dk.length && timingSafeEqual(keyBuf, dk);
}

const normEmail = (e: string) => e.trim().toLowerCase();

export async function createUser(input: {
  email: string;
  password: string;
  name: string;
  /** Explicit marketing-email consent given at sign-up (defaults to no). */
  marketingOptIn?: boolean;
  locale?: string;
}): Promise<PublicUser> {
  await ensureSchema();
  const user = await prisma.user.create({
    data: {
      email: normEmail(input.email),
      passwordHash: hashPassword(input.password),
      name: input.name.trim(),
      marketingOptIn: input.marketingOptIn === true,
      locale: input.locale || "en",
    },
  });
  return { id: user.id, email: user.email, name: user.name };
}

/** Verify sign-in credentials; returns the user on success, else null. */
export async function authenticate(email: string, password: string): Promise<PublicUser | null> {
  await ensureSchema();
  const user = await prisma.user.findUnique({ where: { email: normEmail(email) } });
  if (!user) return null;
  if (!verifyPassword(password, user.passwordHash)) return null;
  return { id: user.id, email: user.email, name: user.name };
}

export async function getUserById(id: string): Promise<(PublicUser & { createdAt: Date }) | null> {
  await ensureSchema();
  const user = await prisma.user.findUnique({ where: { id } });
  return user ? { id: user.id, email: user.email, name: user.name, createdAt: user.createdAt } : null;
}

/**
 * A user's own orders — strictly filtered by userId so one customer can never
 * see another's history. Guest orders (userId null) are never returned here.
 */
export async function getUserOrders(userId: string) {
  await ensureSchema();
  return prisma.order.findMany({
    // Only real orders: an unpaid checkout isn't an order in the history.
    where: { userId, ...REAL_ORDER_WHERE },
    include: { items: true },
    orderBy: { createdAt: "desc" },
  });
}
