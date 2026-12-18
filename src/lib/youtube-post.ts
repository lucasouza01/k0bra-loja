import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "crypto";
import { prisma } from "@/lib/prisma";
import { ensureSchema } from "@/lib/db-bootstrap";
import { fetchBlob } from "@/lib/blob-access";
import { SITE_ORIGIN } from "@/lib/seo";

/**
 * YouTube Shorts (owner, 12 Dec 2026: "mete no admin, tem como automatizar?").
 *
 * Every Instagram Reel the store prepares is also sent to the owner's YouTube
 * channel as a Short through the official YouTube Data API (videos.insert,
 * resumable upload), scheduled for the Reel's slot (`status.publishAt`) — so
 * YouTube itself publishes it at that time. The mirror lives on the Reel row
 * (`InstagramPost.yt*`). Connect once with Google OAuth (`youtube.upload`);
 * the refresh token is AES-GCM sealed in the `yt.token` Setting.
 *
 * Google's rule: videos uploaded by an API project that hasn't passed the
 * YouTube API audit stay PRIVATE. The tab links the (free) audit form.
 */

const TOKEN_KEY = "yt.token";
export const YT_AUTO_KEY = "yt.auto";
export const YT_TITLE_KEY = "yt.title";
export const YT_DESC_KEY = "yt.description";
export const DEFAULT_YT_TITLE = "Football shirts from every era ⚽ #shorts";
export const DEFAULT_YT_DESC = "Shop: https://www.k0bra.store\n\n#footballshirts #football #soccer #retro #shorts";
export const YT_AUDIT_URL = "https://support.google.com/youtube/contact/yt_api_form";

const SCOPES = ["https://www.googleapis.com/auth/youtube.upload", "https://www.googleapis.com/auth/youtube.readonly"];

export function youtubeConfigured(): boolean {
  return !!(process.env.YOUTUBE_CLIENT_ID && process.env.YOUTUBE_CLIENT_SECRET);
}

export function youtubeRedirectUri(): string {
  return `${SITE_ORIGIN}/api/youtube/callback`;
}

export function ytAuthorizeUrl(state: string): string {
  const q = new URLSearchParams({
    client_id: process.env.YOUTUBE_CLIENT_ID ?? "",
    redirect_uri: youtubeRedirectUri(),
    response_type: "code",
    scope: SCOPES.join(" "),
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${q}`;
}

// ------------------------------------------------------------ token store

function key(): Buffer {
  return createHash("sha256").update(`${process.env.AUTH_SECRET || "dev-secret"}:youtube-tokens`).digest();
}
function seal(plain: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const enc = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), enc].map((b) => b.toString("base64url")).join(".");
}
function unseal(sealed: string): string {
  const [iv, tag, enc] = sealed.split(".").map((p) => Buffer.from(p, "base64url"));
  const d = createDecipheriv("aes-256-gcm", key(), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(enc), d.final()]).toString("utf8");
}

type Stored = { refresh: string; access?: string; exp?: number; channelId?: string; channelTitle?: string; connectedAt: number };

async function readToken(): Promise<Stored | null> {
  const row = await prisma.setting.findUnique({ where: { key: TOKEN_KEY } });
  if (!row) return null;
  try {
    return JSON.parse(unseal(row.value)) as Stored;
  } catch {
    return null; // AUTH_SECRET changed → reconnect
  }
}
async function writeToken(t: Stored) {
  const value = seal(JSON.stringify(t));
  await prisma.setting.upsert({ where: { key: TOKEN_KEY }, create: { key: TOKEN_KEY, value }, update: { value } });
}

/** Plain-Portuguese next step for the errors the owner can fix. */
const HINTS: [RegExp, string][] = [
  [/invalid_client|OAuth client was not found/i, "YOUTUBE_CLIENT_ID / YOUTUBE_CLIENT_SECRET na Vercel não estão certos."],
  [/invalid_grant|unauthori[sz]ed|401/i, "A ligação ao YouTube expirou — liga a conta outra vez."],
  [/quotaExceeded|dailyLimitExceeded|rateLimitExceeded/i, "Limite diário da API do YouTube atingido — tenta amanhã."],
  [/uploadLimitExceeded/i, "O YouTube não deixa enviar mais vídeos hoje neste canal."],
  [/youtubeSignupRequired|channelNotFound/i, "Esta conta Google ainda não tem canal do YouTube."],
  [/forbidden|insufficientPermissions|403/i, "Sem permissão para enviar — liga a conta outra vez e aceita o acesso ao YouTube."],
];
function hint(msg: string): string {
  for (const [re, h] of HINTS) if (re.test(msg)) return h;
  return msg.slice(0, 240);
}

async function tokenCall(body: Record<string, string>) {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.YOUTUBE_CLIENT_ID ?? "",
      client_secret: process.env.YOUTUBE_CLIENT_SECRET ?? "",
      ...body,
    }),
    signal: AbortSignal.timeout(20_000),
  });
  const j = (await res.json().catch(() => ({}))) as { access_token?: string; refresh_token?: string; expires_in?: number; error?: string; error_description?: string };
  if (!res.ok || !j.access_token) throw new Error(j.error_description || j.error || `token ${res.status}`);
  return j;
}

async function accessToken(): Promise<string> {
  const t = await readToken();
  if (!t) throw new Error("O YouTube não está ligado.");
  if (t.access && t.exp && t.exp > Date.now() + 60_000) return t.access;
  const j = await tokenCall({ grant_type: "refresh_token", refresh_token: t.refresh });
  await writeToken({ ...t, access: j.access_token, exp: Date.now() + (j.expires_in ?? 3600) * 1000 });
  return j.access_token!;
}

async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const at = await accessToken();
  const headers = new Headers(init.headers);
  headers.set("authorization", `Bearer ${at}`);
  const res = await fetch(`https://www.googleapis.com/youtube/v3/${path}`, { ...init, headers, signal: AbortSignal.timeout(20_000) });
  const j = (await res.json().catch(() => ({}))) as T & { error?: { message?: string; errors?: { reason?: string }[] } };
  if (!res.ok) throw new Error(j.error?.errors?.[0]?.reason || j.error?.message || `youtube ${res.status}`);
  return j;
}

/** OAuth callback: exchange the code, read the channel name, keep the refresh token. */
export async function connectYouTube(code: string): Promise<void> {
  const j = await tokenCall({ grant_type: "authorization_code", code, redirect_uri: youtubeRedirectUri() });
  if (!j.refresh_token) throw new Error("A Google não devolveu um refresh token — tenta ligar outra vez.");
  await writeToken({ refresh: j.refresh_token, access: j.access_token, exp: Date.now() + (j.expires_in ?? 3600) * 1000, connectedAt: Date.now() });
  try {
    const ch = await api<{ items?: { id: string; snippet?: { title?: string } }[] }>("channels?part=snippet&mine=true");
    const c = ch.items?.[0];
    const t = (await readToken())!;
    await writeToken({ ...t, channelId: c?.id, channelTitle: c?.snippet?.title });
  } catch {
    /* the name is only for display */
  }
  // New Reels go to YouTube by default once connected.
  await prisma.setting.upsert({ where: { key: YT_AUTO_KEY }, create: { key: YT_AUTO_KEY, value: "on" }, update: {} });
}

export async function disconnectYouTube(): Promise<void> {
  // Revoke the grant at Google too (best effort), then forget the token.
  const t = await readToken().catch(() => null);
  if (t?.refresh) {
    await fetch("https://oauth2.googleapis.com/revoke", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ token: t.refresh }),
      signal: AbortSignal.timeout(10_000),
    }).catch(() => undefined);
  }
  await prisma.setting.deleteMany({ where: { key: TOKEN_KEY } });
}

export async function youtubeStatus(): Promise<{ configured: boolean; connected: boolean; channelTitle: string | null; channelId: string | null; connectedAt: number | null }> {
  await ensureSchema();
  const t = await readToken();
  return {
    configured: youtubeConfigured(),
    connected: !!t,
    channelTitle: t?.channelTitle ?? null,
    channelId: t?.channelId ?? null,
    connectedAt: t?.connectedAt ?? null,
  };
}

export type YtSettings = { auto: boolean; title: string; description: string };

export async function getYtSettings(): Promise<YtSettings> {
  const rows = await prisma.setting.findMany({ where: { key: { in: [YT_AUTO_KEY, YT_TITLE_KEY, YT_DESC_KEY] } } });
  const m = new Map(rows.map((r) => [r.key, r.value]));
  return {
    auto: (m.get(YT_AUTO_KEY) ?? "on") !== "off",
    title: m.get(YT_TITLE_KEY) || DEFAULT_YT_TITLE,
    description: m.get(YT_DESC_KEY) || DEFAULT_YT_DESC,
  };
}

export async function saveYtSettings(v: Partial<YtSettings>): Promise<void> {
  const set = async (key: string, value: string) =>
    prisma.setting.upsert({ where: { key }, create: { key, value }, update: { value } });
  if (v.auto !== undefined) await set(YT_AUTO_KEY, v.auto ? "on" : "off");
  if (v.title !== undefined) await set(YT_TITLE_KEY, v.title.trim().slice(0, 100) || DEFAULT_YT_TITLE);
  if (v.description !== undefined) await set(YT_DESC_KEY, v.description.trim().slice(0, 4900) || DEFAULT_YT_DESC);
}

// ------------------------------------------------------------ upload

/** YouTube titles: ≤100 chars, no < or >. */
function cleanTitle(s: string): string {
  return s.replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 100) || DEFAULT_YT_TITLE;
}

/**
 * Upload one Reel's video as a Short. A slot more than 15 min ahead is
 * scheduled (private + publishAt — YouTube publishes it then); otherwise it
 * goes public at once. Returns the YouTube video id.
 */
async function uploadShort(p: { videoUrl: string; scheduledAt: Date }, s: YtSettings): Promise<string> {
  // HEAD first so the resumable session knows the size without buffering the video.
  const head = await fetchBlob(p.videoUrl, { method: "HEAD", signal: AbortSignal.timeout(20_000) });
  if (!head.ok) throw new Error("O vídeo deste Reel já não está guardado.");
  const type = head.headers.get("content-type")?.startsWith("video/") ? head.headers.get("content-type")! : "video/mp4";
  const length = Number(head.headers.get("content-length") ?? 0);
  if (!Number.isFinite(length) || length <= 0) throw new Error("Não foi possível ler o tamanho do vídeo.");

  const later = p.scheduledAt.getTime() > Date.now() + 15 * 60_000;
  const meta = {
    snippet: { title: cleanTitle(s.title), description: s.description.slice(0, 4900), categoryId: "17" /* Sports */ },
    status: {
      privacyStatus: later ? "private" : "public",
      ...(later ? { publishAt: p.scheduledAt.toISOString() } : {}),
      selfDeclaredMadeForKids: false,
    },
  };
  const at = await accessToken();
  const init = await fetch("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status", {
    method: "POST",
    headers: {
      authorization: `Bearer ${at}`,
      "content-type": "application/json; charset=UTF-8",
      "x-upload-content-type": type,
      "x-upload-content-length": String(length),
    },
    body: JSON.stringify(meta),
    signal: AbortSignal.timeout(20_000),
  });
  const location = init.headers.get("location");
  if (!init.ok || !location) {
    const j = (await init.json().catch(() => ({}))) as { error?: { message?: string; errors?: { reason?: string }[] } };
    throw new Error(j.error?.errors?.[0]?.reason || j.error?.message || `upload ${init.status}`);
  }

  // Stream the blob into the resumable upload; never hold the whole video in memory.
  const vid = await fetchBlob(p.videoUrl, { signal: AbortSignal.timeout(300_000) });
  if (!vid.ok || !vid.body) throw new Error("O vídeo deste Reel já não está guardado.");
  const gotLength = Number(vid.headers.get("content-length") ?? 0);
  if (gotLength && gotLength !== length) throw new Error("O vídeo mudou durante o envio.");

  type FixedLengthCtor = new (expectedLength: number) => {
    readable: ReadableStream<Uint8Array>;
    writable: WritableStream<Uint8Array>;
  };
  const FixedLengthStream = (globalThis as unknown as { FixedLengthStream?: FixedLengthCtor }).FixedLengthStream;
  let body: ReadableStream<Uint8Array> = vid.body;
  const headers: Record<string, string> = { "content-type": type };
  if (FixedLengthStream) {
    // Workers: FixedLengthStream sets Content-Length while streaming.
    const fixed = new FixedLengthStream(length);
    void vid.body.pipeTo(fixed.writable).catch(() => {});
    body = fixed.readable;
  } else {
    headers["content-length"] = String(length);
  }
  const putInit: RequestInit & { duplex?: "half" } = {
    method: "PUT",
    headers,
    body,
    signal: AbortSignal.timeout(240_000),
  };
  if (!FixedLengthStream) putInit.duplex = "half";
  const put = await fetch(location, putInit);
  const j = (await put.json().catch(() => ({}))) as { id?: string; error?: { message?: string; errors?: { reason?: string }[] } };
  if (!put.ok || !j.id) throw new Error(j.error?.errors?.[0]?.reason || j.error?.message || `upload ${put.status}`);
  return j.id;
}

// ------------------------------------------------------------ queue

const MAX_TRIES = 3;

/** Reels that should get a Short: not cancelled, still have their video. */
const REEL = { kind: "reel", status: { not: "CANCELLED" }, videoUrl: { not: null } } as const;

/** With "auto" on, every Reel made after the channel was linked is queued. */
async function queueNewReels(connectedAt: number) {
  await prisma.instagramPost.updateMany({
    where: { ...REEL, ytStatus: null, createdAt: { gte: new Date(connectedAt) } },
    data: { ytStatus: "QUEUED" },
  });
}

/** Upload what's queued (max 2 per run, ~1 600 quota units each). Never throws. */
export async function runDueYouTube(now = Date.now()): Promise<{ uploaded: number; failed: number }> {
  const out = { uploaded: 0, failed: 0 };
  try {
    await ensureSchema();
    if (!youtubeConfigured()) return out;
    const t = await readToken();
    if (!t) return out;
    const s = await getYtSettings();
    if (s.auto) await queueNewReels(t.connectedAt);

    // An upload cut off mid-way goes back to the queue.
    await prisma.instagramPost.updateMany({
      where: { ytStatus: "UPLOADING", updatedAt: { lt: new Date(now - 15 * 60_000) } },
      data: { ytStatus: "QUEUED", ytError: "Envio interrompido — a tentar de novo." },
    });

    const due = await prisma.instagramPost.findMany({ where: { ...REEL, ytStatus: "QUEUED" }, orderBy: { scheduledAt: "asc" }, take: 2 });
    for (const p of due) {
      const claimed = await prisma.instagramPost.updateMany({
        where: { id: p.id, ytStatus: "QUEUED" },
        data: { ytStatus: "UPLOADING", ytAttempts: { increment: 1 } },
      });
      if (!claimed.count) continue;
      try {
        const id = await uploadShort({ videoUrl: p.videoUrl!, scheduledAt: p.scheduledAt }, s);
        await prisma.instagramPost.update({ where: { id: p.id }, data: { ytStatus: "DONE", ytVideoId: id, ytError: null, ytAt: new Date() } });
        out.uploaded++;
      } catch (e) {
        const msg = hint(e instanceof Error ? e.message : String(e));
        const final = p.ytAttempts + 1 >= MAX_TRIES || /expirou|ligado|não tem canal|já não está|não estão certos/.test(msg);
        await prisma.instagramPost.update({ where: { id: p.id }, data: { ytStatus: final ? "FAILED" : "QUEUED", ytError: msg } });
        if (final) out.failed++;
      }
    }
  } catch (e) {
    console.error("[youtube]", e instanceof Error ? e.message : e);
  }
  return out;
}

/** Throttled trigger for `after()` hooks. */
let lastLocal = 0;
export async function runYouTubeIfDue(): Promise<void> {
  const now = Date.now();
  if (now - lastLocal < 60_000) return;
  lastLocal = now;
  if (!youtubeConfigured()) return;
  try {
    await ensureSchema();
    const t = await readToken();
    if (!t) return;
    const pending = await prisma.instagramPost.count({
      where: { ...REEL, OR: [{ ytStatus: "QUEUED" }, { ytStatus: null, createdAt: { gte: new Date(t.connectedAt) } }] },
    });
    if (pending) await runDueYouTube(now);
  } catch {
    /* never break a page */
  }
}

/** Queue actions from the tab. */
export async function setShortState(id: string, to: "QUEUED" | "SKIP") {
  await prisma.instagramPost.updateMany({
    where: { id, kind: "reel", OR: [{ ytStatus: null }, { ytStatus: { in: ["QUEUED", "FAILED", "SKIP"] } }] },
    data: to === "QUEUED" ? { ytStatus: "QUEUED", ytAttempts: 0, ytError: null } : { ytStatus: "SKIP" },
  });
}

/** While a Reel still waits for YouTube its video must not be freed (cleanup skips these). */
export const YT_PENDING = ["QUEUED", "UPLOADING"];
