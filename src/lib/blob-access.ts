import "server-only";
import { createHash, createHmac, timingSafeEqual } from "crypto";
import { del, issueSignedToken, presignUrl, put } from "@vercel/blob";
import { getSettings, setSettings } from "./settings";
import { ensureBlobToken } from "./blob-token";

ensureBlobToken();

/**
 * Vercel Blob stores are either PUBLIC (anyone with the URL can read) or
 * PRIVATE (reads need the store token). The store's mode is decided in the
 * Vercel dashboard, so the code works with both:
 *  - `blobAccess()` finds out which one this store is (one tiny probe, cached);
 *  - `putBlob()` writes with the right access;
 *  - `blobViewUrl()` turns a private blob URL into a signed link to our own
 *    proxy (`/api/media/blob`), so browsers, the storefront and Instagram can
 *    still fetch it; public URLs are returned unchanged;
 *  - `fetchBlob()` reads a blob server-side (token added for private ones).
 */

export type BlobAccess = "public" | "private";

const KEY = "blob.access";
const PROXY_BASE = "https://www.k0bra.store/api/media/blob";

const token = () => process.env.BLOB_READ_WRITE_TOKEN ?? "";
const tokenTag = () => createHash("sha256").update(token()).digest("hex").slice(0, 12);

export const isPrivateStoreError = (e: unknown) => /private (access|store)|private store/i.test(e instanceof Error ? e.message : String(e));

export function isPrivateBlobUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  try {
    const h = new URL(url).hostname;
    return h.endsWith(".blob.vercel-storage.com") && h.includes(".private.");
  } catch {
    return false;
  }
}

let memo: { tag: string; access: BlobAccess } | null = null;

async function remember(access: BlobAccess) {
  memo = { tag: tokenTag(), access };
  await setSettings({ [KEY]: `${access}|${memo.tag}` }).catch(() => {});
}

/** Which access this store accepts. Cached per token (a new store is probed again). */
export async function blobAccess(): Promise<BlobAccess> {
  const tag = tokenTag();
  if (memo?.tag === tag) return memo.access;
  const saved = ((await getSettings())[KEY] ?? "").split("|");
  if (saved[1] === tag && (saved[0] === "public" || saved[0] === "private")) {
    memo = { tag, access: saved[0] };
    return memo.access;
  }
  if (!token()) return "public";
  try {
    const probe = await put(`probe/${Date.now()}.txt`, "ok", { access: "public", addRandomSuffix: true, contentType: "text/plain" });
    await del(probe.url).catch(() => {});
    await remember("public");
  } catch (e) {
    if (!isPrivateStoreError(e)) throw e;
    await remember("private");
  }
  return memo!.access;
}

/** `put` with the store's access; learns "private" from the error if the cache was wrong. */
export async function putBlob(pathname: string, body: Parameters<typeof put>[1], opts: Omit<Parameters<typeof put>[2], "access">) {
  const access = await blobAccess();
  try {
    return await put(pathname, body, { ...opts, access } as Parameters<typeof put>[2]);
  } catch (e) {
    if (access === "public" && isPrivateStoreError(e)) {
      await remember("private");
      return put(pathname, body, { ...opts, access: "private" } as Parameters<typeof put>[2]);
    }
    throw e;
  }
}

function sign(url: string): string {
  const secret = process.env.AUTH_SECRET || process.env.CRON_SECRET || "k0bra";
  return createHmac("sha256", secret).update(`blob:${url}`).digest("base64url").slice(0, 32);
}

export function verifyBlobSig(url: string, sig: string): boolean {
  const want = Buffer.from(sign(url));
  const got = Buffer.from(sig || "");
  return want.length === got.length && timingSafeEqual(want, got);
}

/** A URL anyone can GET: the blob URL itself when public, else a signed link to our proxy. */
export function blobViewUrl(url: string): string;
export function blobViewUrl(url: string | null): string | null;
export function blobViewUrl(url: string | null): string | null {
  if (!url || !isPrivateBlobUrl(url)) return url;
  const ext = (new URL(url).pathname.match(/\.([a-z0-9]{2,5})$/i)?.[1] ?? "bin").toLowerCase();
  return `${PROXY_BASE}/f.${ext}?${new URLSearchParams({ u: url, s: sign(url) })}`;
}

/** Server-side read (HEAD / ranged GET work too); adds the store token for private blobs. */
export function fetchBlob(url: string, init: RequestInit = {}): Promise<Response> {
  if (!isPrivateBlobUrl(url)) return fetch(url, init);
  const headers = new Headers(init.headers);
  headers.set("authorization", `Bearer ${token()}`);
  return fetch(url, { ...init, headers });
}

/**
 * A short-lived direct link to a private blob (no bandwidth through our
 * function, any size, Range works). Delegations are cached for ~5 h.
 */
const delegations = new Map<string, { token: Awaited<ReturnType<typeof issueSignedToken>>; until: number }>();

export async function presignedBlobUrl(url: string): Promise<string> {
  const pathname = decodeURIComponent(new URL(url).pathname.replace(/^\/+/, ""));
  const now = Date.now();
  let d = delegations.get(pathname);
  if (!d || d.until - now < 60 * 60_000) {
    const validUntil = now + 6 * 60 * 60_000;
    const token = await issueSignedToken({ pathname, operations: ["get", "head"], validUntil });
    d = { token, until: Math.min(validUntil, token.validUntil) };
    delegations.set(pathname, d);
    if (delegations.size > 500) delegations.delete(delegations.keys().next().value!);
  }
  const { presignedUrl } = await presignUrl(d.token, { operation: "get", pathname, access: "private" });
  return presignedUrl;
}
