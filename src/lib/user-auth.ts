import "server-only";
import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";

/**
 * Storefront customer session: a signed, HttpOnly JWT cookie (via `jose`,
 * AUTH_SECRET). Separate from the admin session cookie. The token's subject is
 * the user id — order history is always queried by that id, never by email, so
 * accounts are strictly isolated.
 */
export const USER_SESSION_COOKIE = "k0bra_session";
const MAX_AGE = 60 * 60 * 24 * 30; // 30 days

function secretKey() {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET is not set");
  return new TextEncoder().encode(secret);
}

export async function createUserSession(user: { id: string; email: string }) {
  const token = await new SignJWT({ email: user.email, kind: "user" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(secretKey());

  const store = await cookies();
  store.set(USER_SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function destroyUserSession() {
  const store = await cookies();
  store.delete(USER_SESSION_COOKIE);
}

/** The signed-in customer (id + email) from the cookie, or null. */
export async function getCurrentUser(): Promise<{ id: string; email: string } | null> {
  const store = await cookies();
  const token = store.get(USER_SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey());
    if (payload.kind !== "user" || !payload.sub) return null;
    return { id: String(payload.sub), email: String(payload.email ?? "") };
  } catch {
    return null;
  }
}
