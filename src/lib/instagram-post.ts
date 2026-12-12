import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes, randomInt } from "crypto";
import sharp from "sharp";
import { prisma } from "./prisma";
import type { Prisma } from "@prisma/client";
import { ensureSchema } from "./db-bootstrap";
import { getSettings, setSettings } from "./settings";
import { resetSocialQueuesOnce } from "./social";
import { del } from "@vercel/blob";
import { blobViewUrl, putBlob } from "./blob-access";
import { fetchTikTokVideo, isTikTokCdnUrl, lookupTikTok } from "./tiktok";
import { asImportOptions, downloadTikTokImage, importBundledCovers, mediaUrl, pickImages, type ImportOptions } from "./tiktok-carousel";
import { notifyInstagramFailure } from "./automations";
import { firstLink, lookupWebImages } from "./web-images";
import { YT_PENDING } from "./youtube-post";

/**
 * Instagram autopilot (Admin → Instagram). Two kinds of post share one queue:
 * - **reel**: a video uploaded from the phone (Vercel Blob) or pulled from the
 *   store's OWN TikTok (clean, no-watermark stream), slots 13h · 20h Lisbon;
 *   mode "auto" (published here) or "app" (status APP: the owner schedules it
 *   in the Instagram app to add trending music — it still holds its slot).
 * - **carousel**: a TikTok carousel link → cover from the shared pool + up to 9
 *   shuffled photos made 1:1 (square), slot 17h Lisbon.
 * The server publishes it with the Instagram API with Instagram Login
 * (graph.instagram.com, Content Publishing) — a real post, no app tap.
 *
 * Env: INSTAGRAM_APP_ID, INSTAGRAM_APP_SECRET (Meta app → Instagram →
 * "API setup with Instagram login"). Tokens are long-lived (60 days),
 * refreshed automatically, AES-GCM encrypted at rest (key from AUTH_SECRET).
 */

const GRAPH = "https://graph.instagram.com"; // Instagram Login tokens
const FB_GRAPH = "https://graph.facebook.com"; // Unified login (system-user token)
const VERSION = "v23.0";
const SCOPES = ["instagram_business_basic", "instagram_business_content_publish"];
export const IG_MAX_PHOTOS = 10; // Instagram's carousel limit (cover + 9)
const IG_SIDE = 1080; // carousel photos are 1:1 (owner, Dec 2026)
const DEFAULT_CAROUSEL_HOURS = [17];
const DEFAULT_REEL_HOURS = [13, 20];
export const IG_MAX_VIDEO_BYTES = 300 * 1024 * 1024;
/** Standard Reel caption (owner, 9 Dec 2026): "Available in bio" + a Christmas emoji + the standard hashtags. */
export const DEFAULT_IG_REEL_CAPTION = "Available in bio 🎄\n\n#futebol #camisolasdefutebol #football #footballshirts #k0bra";
const OLD_IG_REEL_CAPTION = "Som ligado 🔊 Camisolas de futebol na K0bra — link na bio.\n\n#futebol #camisolasdefutebol #footballshirts #unboxing #k0bra";
export const DEFAULT_IG_CAPTION = "🐍 Camisolas de futebol na K0bra — link na bio.\n\n#futebol #camisolasdefutebol #football #footballshirts #k0bra";
/** Statuses that occupy a slot. */
const LIVE = ["SCHEDULED", "PUBLISHING", "PROCESSING", "PUBLISHED", "APP", "BOOKED"];
export type IgKind = "carousel" | "reel";
export type IgMode = "auto" | "app";

function appId(): string {
  return (process.env.INSTAGRAM_APP_ID ?? "").trim();
}
function appSecret(): string {
  return (process.env.INSTAGRAM_APP_SECRET ?? "").trim();
}
/**
 * Unified login (what Meta offers new apps): the owner generates a
 * never-expiring system-user token in the app dashboard (configuration with
 * the store's Instagram account as asset + instagram_basic,
 * instagram_content_publish) and puts it in Vercel as INSTAGRAM_ACCESS_TOKEN
 * (optional INSTAGRAM_USER_ID). Calls then go to graph.facebook.com; no
 * "connect" button. Without it, the Instagram Login OAuth flow below is used.
 */
function envToken(): string {
  return (process.env.INSTAGRAM_ACCESS_TOKEN ?? "").trim();
}
export function instagramTokenMode(): boolean {
  return !!envToken();
}

export function instagramConfigured(): boolean {
  if (instagramTokenMode()) return true;
  return !!appId() && !!appSecret();
}
export function instagramRedirectUri(): string {
  return (process.env.INSTAGRAM_REDIRECT_URI || "https://www.k0bra.store/api/instagram/callback").trim();
}

// ------------------------------------------------------------ token crypto

function key(): Buffer {
  return createHash("sha256").update(`${process.env.AUTH_SECRET || "dev-secret"}:instagram-tokens`).digest();
}
function seal(plain: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const enc = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), enc].map((b) => b.toString("base64url")).join(".");
}
function unseal(sealed: string): string {
  const [iv, tag, enc] = sealed.split(".").map((s) => Buffer.from(s, "base64url"));
  const d = createDecipheriv("aes-256-gcm", key(), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(enc), d.final()]).toString("utf8");
}

// ------------------------------------------------------------ API

type IgError = { message?: string; code?: number; error_subcode?: number; error_user_msg?: string };

async function igFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(30_000) });
  const text = await res.text();
  let json: (T & { error?: IgError; error_message?: string }) | null = null;
  try {
    json = JSON.parse(text);
  } catch {
    /* not JSON */
  }
  const err = json?.error;
  if (!res.ok || err) {
    const msg = err?.error_user_msg || err?.message || json?.error_message || text.slice(0, 200) || `HTTP ${res.status}`;
    throw new Error(`O Instagram recusou: ${msg}`);
  }
  return json as T;
}

function api<T>(path: string, token: string, params: Record<string, string> = {}, method: "GET" | "POST" = "POST") {
  const p = new URLSearchParams({ ...params, access_token: token });
  const host = envToken() && token === envToken() ? FB_GRAPH : GRAPH;
  const url = `${host}/${VERSION}/${path}`;
  return method === "GET"
    ? igFetch<T>(`${url}?${p}`)
    : igFetch<T>(url, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: p });
}

// ------------------------------------------------------------ account

export function igAuthorizeUrl(state: string): string {
  const p = new URLSearchParams({
    enable_fb_login: "0",
    force_authentication: "1",
    client_id: appId(),
    redirect_uri: instagramRedirectUri(),
    response_type: "code",
    scope: SCOPES.join(","),
    state,
  });
  return `https://www.instagram.com/oauth/authorize?${p}`;
}

/** Login redirect → short-lived token → long-lived (60 d) token → account row. */
export async function connectInstagram(code: string) {
  const form = new URLSearchParams({
    client_id: appId(),
    client_secret: appSecret(),
    grant_type: "authorization_code",
    redirect_uri: instagramRedirectUri(),
    code: code.replace(/#_$/, ""),
  });
  type Short = { access_token?: string; user_id?: string | number; data?: { access_token: string; user_id: string | number }[] };
  const short = await igFetch<Short>("https://api.instagram.com/oauth/access_token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: form,
  });
  const shortToken = short.access_token ?? short.data?.[0]?.access_token;
  if (!shortToken) throw new Error("O Instagram não devolveu um token.");
  const long = await igFetch<{ access_token: string; expires_in: number }>(
    `${GRAPH}/access_token?${new URLSearchParams({ grant_type: "ig_exchange_token", client_secret: appSecret(), access_token: shortToken })}`,
  );
  const me = await api<{ user_id?: string | number; id: string; username?: string; account_type?: string }>(
    "me",
    long.access_token,
    { fields: "user_id,username,account_type" },
    "GET",
  );
  const igUserId = String(me.user_id ?? me.id);
  await ensureSchema();
  await prisma.instagramAccount.deleteMany({ where: { NOT: { igUserId } } }); // one store account
  const data = {
    username: me.username ?? "",
    accountType: me.account_type ?? "",
    accessToken: seal(long.access_token),
    expiresAt: new Date(Date.now() + (long.expires_in || 60 * 86400) * 1000),
  };
  await prisma.instagramAccount.upsert({ where: { igUserId }, create: { igUserId, ...data }, update: data });
}

type TokenAccount = { igUserId: string; username: string };
const TOKEN_ACCOUNT_KEY = "ig.token.account";

/** The Instagram account the env token can publish to (cached per token). */
async function tokenAccount(): Promise<TokenAccount> {
  const token = envToken();
  const tag = createHash("sha256").update(token).digest("hex").slice(0, 16);
  const cached = (await getSettings())[TOKEN_ACCOUNT_KEY];
  if (cached) {
    try {
      const c = JSON.parse(cached) as TokenAccount & { tag: string };
      if (c.tag === tag && c.igUserId) return { igUserId: c.igUserId, username: c.username };
    } catch {
      /* re-discover */
    }
  }
  let acc: TokenAccount | null = null;
  const fixedId = (process.env.INSTAGRAM_USER_ID ?? "").trim();
  if (fixedId) {
    const r = await api<{ id: string; username?: string }>(fixedId, token, { fields: "id,username" }, "GET");
    acc = { igUserId: String(r.id), username: r.username ?? "" };
  } else {
    const tries: (() => Promise<TokenAccount | null>)[] = [
      async () => {
        const r = await api<{ data?: { id: string; username?: string }[] }>("me/assigned_instagram_accounts", token, { fields: "id,username" }, "GET");
        const a = r.data?.[0];
        return a ? { igUserId: String(a.id), username: a.username ?? "" } : null;
      },
      async () => {
        const r = await api<{ data?: { instagram_business_account?: { id: string; username?: string } }[] }>(
          "me/accounts",
          token,
          { fields: "instagram_business_account{id,username}" },
          "GET",
        );
        const a = r.data?.find((p) => p.instagram_business_account)?.instagram_business_account;
        return a ? { igUserId: String(a.id), username: a.username ?? "" } : null;
      },
    ];
    let lastErr: unknown = null;
    for (const t of tries) {
      try {
        acc = await t();
        if (acc) break;
      } catch (e) {
        lastErr = e;
      }
    }
    if (!acc) {
      throw new Error(
        lastErr instanceof Error
          ? `Não encontrei a conta do Instagram com esse token. ${lastErr.message}`
          : "Não encontrei a conta do Instagram com esse token — confirma que escolheste a conta da loja como “ativo” ao gerar o token.",
      );
    }
  }
  await setSettings({ [TOKEN_ACCOUNT_KEY]: JSON.stringify({ ...acc, tag }) });
  return acc;
}

/** For the admin: which mode, the account, and why it isn't working (if it isn't). */
export async function instagramStatus(): Promise<{
  tokenMode: boolean;
  account: { igUserId: string; username: string } | null;
  error: string | null;
}> {
  if (!instagramTokenMode()) {
    const a = await getInstagramAccount();
    return { tokenMode: false, account: a ? { igUserId: a.igUserId, username: a.username } : null, error: null };
  }
  try {
    return { tokenMode: true, account: await tokenAccount(), error: null };
  } catch (e) {
    return { tokenMode: true, account: null, error: e instanceof Error ? e.message : String(e) };
  }
}

export async function getInstagramAccount() {
  await ensureSchema();
  if (instagramTokenMode()) {
    try {
      const a = await tokenAccount();
      const far = new Date("2100-01-01T00:00:00Z");
      return { id: "env", igUserId: a.igUserId, username: a.username, accountType: "BUSINESS", expiresAt: far, updatedAt: far };
    } catch {
      return null;
    }
  }
  return prisma.instagramAccount.findFirst({
    orderBy: { updatedAt: "desc" },
    select: { id: true, igUserId: true, username: true, accountType: true, expiresAt: true, updatedAt: true },
  });
}

export async function disconnectInstagram() {
  await prisma.instagramAccount.deleteMany({});
}

/** Valid token for the connected account; refreshed when < 7 days are left. */
async function session(): Promise<{ token: string; igUserId: string }> {
  if (instagramTokenMode()) return { token: envToken(), igUserId: (await tokenAccount()).igUserId };
  const acc = await prisma.instagramAccount.findFirst({ orderBy: { updatedAt: "desc" } });
  if (!acc) throw new Error("A conta do Instagram não está ligada.");
  if (acc.expiresAt.getTime() < Date.now()) throw new Error("O login do Instagram expirou — liga a conta outra vez.");
  let token = unseal(acc.accessToken);
  const left = acc.expiresAt.getTime() - Date.now();
  const age = Date.now() - acc.updatedAt.getTime();
  if (left < 7 * 86400_000 && age > 86400_000) {
    try {
      const r = await igFetch<{ access_token: string; expires_in: number }>(
        `${GRAPH}/refresh_access_token?${new URLSearchParams({ grant_type: "ig_refresh_token", access_token: token })}`,
      );
      token = r.access_token;
      await prisma.instagramAccount.update({
        where: { id: acc.id },
        data: { accessToken: seal(token), expiresAt: new Date(Date.now() + r.expires_in * 1000) },
      });
    } catch (e) {
      console.error("[instagram-refresh]", e instanceof Error ? e.message : e);
    }
  }
  return { token, igUserId: acc.igUserId };
}

// ------------------------------------------------------------ settings + slots

export type IgSettings = {
  caption: string;
  reelCaption: string;
  carouselHours: number[];
  reelHours: number[];
  tiktokHandle: string;
  /** "auto" = published here via the API · "app" = the owner schedules it (Metricool / Instagram app). */
  via: IgMode;
};

/** The daily plan (owner): 2 reels + 1 carousel a day. */
export const IG_REELS_PER_DAY = 2;
export const IG_CAROUSELS_PER_DAY = 1;

/**
 * Exactly `n` distinct daily hours: the typed ones first (sorted, max n), then
 * topped up from `defaults`, then from the other hours of the day.
 */
export function exactHours(typed: number[], defaults: number[], n: number): number[] {
  const out = [...new Set(typed)].slice(0, n);
  for (const h of [...defaults, ...Array.from({ length: 24 }, (_, i) => i)]) {
    if (out.length >= n) break;
    if (!out.includes(h)) out.push(h);
  }
  return out.sort((a, b) => a - b);
}

export function parseHours(v: string | undefined, fallback: number[], max = 12): number[] {
  const hs = [...new Set((v ?? "").split(/[^0-9]+/).filter(Boolean).map(Number))]
    .filter((h) => Number.isInteger(h) && h >= 0 && h <= 23)
    .sort((a, b) => a - b);
  return hs.length ? hs.slice(0, max) : fallback;
}

const cleanHandle = (v: string | undefined) => (v ?? "").trim().replace(/^@+/, "").toLowerCase().slice(0, 40);

export async function getIgSettings(): Promise<IgSettings> {
  // Read fresh (not the 5-min settings cache) so a caption/hours change applies at once.
  await ensureSchema();
  const s = Object.fromEntries(
    (await prisma.setting.findMany({ where: { key: { startsWith: "ig." } }, select: { key: true, value: true } })).map((r) => [r.key, r.value]),
  );
  return {
    caption: s["ig.caption"] ?? DEFAULT_IG_CAPTION,
    reelCaption: s["ig.reelCaption"] || DEFAULT_IG_REEL_CAPTION,
    carouselHours: exactHours(parseHours(s["ig.carouselHours"], DEFAULT_CAROUSEL_HOURS, IG_CAROUSELS_PER_DAY), DEFAULT_CAROUSEL_HOURS, IG_CAROUSELS_PER_DAY),
    reelHours: exactHours(parseHours(s["ig.reelHours"], DEFAULT_REEL_HOURS, IG_REELS_PER_DAY), DEFAULT_REEL_HOURS, IG_REELS_PER_DAY),
    tiktokHandle: cleanHandle(s["ig.tiktokHandle"]),
    via: s["ig.via"] === "app" ? "app" : "auto",
  };
}

/** Can the store itself publish (a Meta connection exists)? */
export async function canPublishHere(): Promise<boolean> {
  if (instagramTokenMode()) return true;
  if (!instagramConfigured()) return false;
  await ensureSchema();
  return (await prisma.instagramAccount.count()) > 0;
}

/** What a new post really gets: without a connection (or by choice) everything is "app". */
async function effectiveMode(wanted: IgMode, via: IgMode): Promise<IgMode> {
  if (wanted === "app" || via === "app") return "app";
  return (await canPublishHere()) ? "auto" : "app";
}

export async function saveIgSettings(v: {
  caption: string;
  reelCaption: string;
  carouselHours: string;
  reelHours: string;
  tiktokHandle: string;
  via?: string;
}) {
  await setSettings({
    ...(v.via !== undefined ? { "ig.via": v.via === "app" ? "app" : "auto" } : {}),
    "ig.caption": v.caption.slice(0, 2200),
    "ig.reelCaption": v.reelCaption.trim().slice(0, 2200) || DEFAULT_IG_REEL_CAPTION,
    "ig.carouselHours": exactHours(parseHours(v.carouselHours, DEFAULT_CAROUSEL_HOURS, IG_CAROUSELS_PER_DAY), DEFAULT_CAROUSEL_HOURS, IG_CAROUSELS_PER_DAY).join(","),
    "ig.reelHours": exactHours(parseHours(v.reelHours, DEFAULT_REEL_HOURS, IG_REELS_PER_DAY), DEFAULT_REEL_HOURS, IG_REELS_PER_DAY).join(","),
    "ig.tiktokHandle": cleanHandle(v.tiktokHandle),
  });
}

const lisbonFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Lisbon",
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});
function lisbonParts(at: Date) {
  const parts = lisbonFmt.formatToParts(at);
  const g = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  return { y: g("year"), m: g("month") - 1, d: g("day"), h: g("hour"), min: g("minute") };
}
/** The UTC instant of `hour`:00 Lisbon time on Lisbon calendar day y-m-d. */
function lisbonAt(y: number, m: number, d: number, hour: number): Date {
  const guess = Date.UTC(y, m, d, hour);
  const p = lisbonParts(new Date(guess));
  const offset = Date.UTC(p.y, p.m, p.d, p.h, p.min) - guess; // Lisbon − UTC
  return new Date(guess - offset);
}

/** First daily slot of this kind ≥ 5 min from now that no live post holds (gaps get filled first). */
export async function nextIgSlot(kind: IgKind, now = Date.now(), hours?: number[], skipId?: string): Promise<Date> {
  const st = hours ? null : await getIgSettings();
  const hs = hours ?? (kind === "reel" ? st!.reelHours : st!.carouselHours);
  const taken = new Set(
    (
      await prisma.instagramPost.findMany({
        where: { kind, status: { in: LIVE }, scheduledAt: { gte: new Date(now) }, ...(skipId ? { NOT: { id: skipId } } : {}) },
        select: { scheduledAt: true },
      })
    ).map((p) => p.scheduledAt.getTime()),
  );
  const today = lisbonParts(new Date(now));
  for (let day = 0; day < 400; day++) {
    for (const h of hs) {
      const t = lisbonAt(today.y, today.m, today.d + day, h);
      if (t.getTime() >= now + 5 * 60_000 && !taken.has(t.getTime())) return t;
    }
  }
  return new Date(now + 86400_000);
}

// ------------------------------------------------------------ photos

/**
 * 1080×1080 (1:1) JPEG without cutting the shirt, EXIF rotation applied, no
 * metadata. A near-square photo is cropped to the square on its interesting
 * part (sharp's attention); a taller/wider one is cropped at most to 4:5 and
 * the rest of the square is filled with the photo's own darkened blur.
 */
async function toSquare(data: Buffer): Promise<Buffer> {
  const rotated = await sharp(data).rotate().flatten({ background: "#ffffff" }).toBuffer();
  const { width: w = IG_SIDE, height: h = IG_SIDE } = await sharp(rotated).metadata();
  const short = Math.min(w, h);
  const jpeg = (img: ReturnType<typeof sharp>) => img.jpeg({ quality: 90, mozjpeg: true }).toBuffer();
  if (Math.max(w, h) / short < 1.2) {
    return jpeg(sharp(rotated).resize(IG_SIDE, IG_SIDE, { fit: "cover", position: sharp.strategy.attention }));
  }
  const long = Math.round(short * 1.25);
  const scale = IG_SIDE / long;
  const fw = Math.round((w > h ? long : short) * scale);
  const fh = Math.round((h > w ? long : short) * scale);
  const fg = await sharp(rotated).resize(fw, fh, { fit: "cover", position: sharp.strategy.attention }).toBuffer();
  const bg = await sharp(rotated).resize(IG_SIDE, IG_SIDE, { fit: "cover" }).blur(40).modulate({ brightness: 0.6 }).toBuffer();
  return jpeg(sharp(bg).composite([{ input: fg, left: Math.round((IG_SIDE - fw) / 2), top: Math.round((IG_SIDE - fh) / 2) }]));
}

/**
 * One-off (owner, Dec 2026: carousel photos must be 1:1): the photos of
 * carousels still waiting (made at 4:5) become square too — as new media rows,
 * since `/api/tiktok/media/<id>` is cached as immutable.
 */
const SQUARE_KEY = "ig.square.2026-12-09";
let squareDone = false;
export async function squareQueuedIgPhotosOnce(): Promise<void> {
  if (squareDone) return;
  await ensureSchema();
  try {
    await prisma.setting.create({ data: { key: SQUARE_KEY, value: new Date().toISOString() } });
  } catch {
    squareDone = true; // already done (or running elsewhere)
    return;
  }
  const posts = await prisma.instagramPost.findMany({
    where: { kind: "carousel", status: { in: ["SCHEDULED", "APP", "FAILED", "BOOKED"] } },
    select: { id: true, photoIds: true },
  });
  for (const p of posts) {
    const next: string[] = [];
    const old: string[] = [];
    for (const id of p.photoIds) {
      const m = await prisma.tikTokMedia.findUnique({ where: { id }, select: { data: true, kind: true } });
      if (!m || m.kind !== "ig") {
        next.push(id);
        continue;
      }
      const meta = await sharp(Buffer.from(m.data)).metadata();
      if (meta.width === meta.height) {
        next.push(id);
        continue;
      }
      next.push(await saveIgPhoto(Buffer.from(m.data)));
      old.push(id);
    }
    if (!old.length) continue;
    await prisma.instagramPost.update({ where: { id: p.id }, data: { photoIds: next } });
    await prisma.tikTokMedia.deleteMany({ where: { id: { in: old }, kind: "ig" } });
  }
  squareDone = true;
}

async function saveIgPhoto(data: Buffer): Promise<string> {
  const jpg = await toSquare(data);
  const row = await prisma.tikTokMedia.create({
    data: { kind: "ig", mime: "image/jpeg", data: new Uint8Array(jpg), size: jpg.length },
    select: { id: true },
  });
  return row.id;
}

/** Same rotation as TikTok, with Instagram's own history: least-used cover, never the last one. */
async function pickIgCover(): Promise<{ id: string } | null> {
  await importBundledCovers();
  const covers = await prisma.tikTokMedia.findMany({ where: { kind: "cover" }, select: { id: true } });
  if (!covers.length) return null;
  const recent = await prisma.instagramPost.findMany({
    where: { coverId: { not: null } },
    orderBy: { createdAt: "desc" },
    select: { coverId: true },
    take: Math.max(100, covers.length * 2),
  });
  const uses = new Map(covers.map((c) => [c.id, 0]));
  for (const r of recent) if (r.coverId && uses.has(r.coverId)) uses.set(r.coverId, uses.get(r.coverId)! + 1);
  const last = recent.find((r) => r.coverId && uses.has(r.coverId))?.coverId;
  const min = Math.min(...uses.values());
  let pool = covers.filter((c) => uses.get(c.id) === min && c.id !== last);
  if (!pool.length) pool = covers.filter((c) => c.id !== last);
  if (!pool.length) pool = covers;
  return pool[randomInt(pool.length)];
}

export type IgScheduled = { postId: string; scheduledAt: Date; mode: IgMode; photos: number; left: number; duplicateOf: Date | null };

/** Photos of a TikTok carousel (TikTok order). */
async function tiktokPhotos(link: string, how: ImportOptions) {
  const post = await lookupTikTok(link);
  if (post.kind !== "photo" || post.images.length === 0) {
    throw new Error("Esse link do TikTok não é um carrossel de fotos (é um vídeo?). Cola o link de um post com fotos.");
  }
  const dup = await prisma.instagramPost.findFirst({
    where: { kind: "carousel", status: { not: "CANCELLED" }, sourceUrl: { endsWith: `/photo/${post.id}` } },
    orderBy: { scheduledAt: "desc" },
    select: { scheduledAt: true },
  });
  const { picked, available } = pickImages(post.images, how, IG_MAX_PHOTOS - 1);
  const downloaded: Buffer[] = [];
  for (const img of picked) downloaded.push((await downloadTikTokImage(img.url)).data);
  return {
    source: `https://www.tiktok.com/@${post.author || "i"}/photo/${post.id}`,
    downloaded,
    left: Math.max(0, available - picked.length),
    dup: dup?.scheduledAt ?? null,
  };
}

/** Photos of any other page (Pinterest, a shop / marketplace product, Yupoo, a direct image…), page order. */
async function webPhotos(link: string, how: ImportOptions) {
  const web = await lookupWebImages(link);
  const dup = await prisma.instagramPost.findFirst({
    where: { kind: "carousel", status: { not: "CANCELLED" }, sourceUrl: web.source },
    orderBy: { scheduledAt: "desc" },
    select: { scheduledAt: true },
  });
  // "Apagar a 1.ª foto" is about TikTok's text slide — a shop's 1st photo is the product itself.
  const { picked, available } = pickImages(web.images, { ...how, skipFirst: false }, IG_MAX_PHOTOS - 1);
  return { source: web.source, downloaded: picked, left: Math.max(0, available - picked.length), dup: dup?.scheduledAt ?? null };
}

/** A link (TikTok carousel, Pinterest, shop, marketplace…) → cover + up to 9 1:1 photos → scheduled Instagram post. */
export async function scheduleInstagramFromLink(
  link: string,
  options?: Partial<ImportOptions>,
  coverId?: string | null,
): Promise<IgScheduled> {
  const how = asImportOptions(options);
  await ensureSchema();
  const settings = await getIgSettings();
  // The owner's pick from the cover pool, else the usual rotation.
  const chosen = coverId
    ? await prisma.tikTokMedia.findFirst({ where: { id: coverId, kind: "cover" }, select: { id: true } })
    : null;
  const cover = chosen ?? (await pickIgCover());
  if (!cover) throw new Error("Ainda não há capas. Adiciona-as na aba TikTok → Definições → Capas (são as mesmas).");

  const host = firstLink(link).hostname.toLowerCase();
  const fromTikTok = host === "tiktok.com" || host.endsWith(".tiktok.com");
  const { source, downloaded, left, dup } = fromTikTok ? await tiktokPhotos(link, how) : await webPhotos(link, how);

  const coverRow = await prisma.tikTokMedia.findUniqueOrThrow({ where: { id: cover.id }, select: { data: true } });
  const ids = [await saveIgPhoto(Buffer.from(coverRow.data))];
  for (const d of downloaded) ids.push(await saveIgPhoto(d));

  const scheduledAt = await nextIgSlot("carousel", Date.now(), settings.carouselHours);
  const mode = await effectiveMode("auto", settings.via);
  const row = await prisma.instagramPost.create({
    data: {
      kind: "carousel",
      mode,
      status: mode === "app" ? "APP" : "SCHEDULED",
      caption: settings.caption,
      photoIds: ids,
      coverId: cover.id,
      sourceUrl: source,
      scheduledAt,
    },
  });
  return { postId: row.id, scheduledAt, mode, photos: ids.length, left, duplicateOf: dup };
}

/** Marks an uploaded (not pool) cover in `coverId`; any non-null coverId = photoIds[0] is a cover we made. */
const UPLOADED_COVER = "upload";

export type CarouselCoverPick = { poolId: string } | { photoId: string } | { image: Buffer };

/**
 * "Mudar capa" of a queued carousel: a cover from the pool, one of the carousel's
 * own photos (moved to the front), or an uploaded image (squared like the rest).
 */
export async function setCarouselCover(postId: string, pick: CarouselCoverPick) {
  const p = await prisma.instagramPost.findUnique({ where: { id: postId } });
  if (!p || p.kind !== "carousel" || !["SCHEDULED", "FAILED", "APP"].includes(p.status)) {
    throw new Error("Este post já não pode ser mudado.");
  }
  // photoIds[0] is a cover we made (pool / upload) → it goes away; else it is a real photo → it stays.
  const madeCover = p.coverId ? p.photoIds[0] : null;
  const photos = madeCover ? p.photoIds.slice(1) : [...p.photoIds];
  let ids: string[];
  let coverId: string | null;
  if ("photoId" in pick) {
    if (!photos.includes(pick.photoId)) throw new Error("Essa foto não é deste carrossel.");
    ids = [pick.photoId, ...photos.filter((id) => id !== pick.photoId)];
    coverId = null;
  } else {
    let data: Buffer;
    if ("poolId" in pick) {
      const row = await prisma.tikTokMedia.findFirst({ where: { id: pick.poolId, kind: "cover" }, select: { data: true } });
      if (!row) throw new Error("Essa capa já não existe.");
      data = Buffer.from(row.data);
      coverId = pick.poolId;
    } else {
      data = pick.image;
      coverId = UPLOADED_COVER;
    }
    ids = [await saveIgPhoto(data), ...photos];
  }
  const dropped = ids.slice(IG_MAX_PHOTOS); // Instagram takes 10 at most
  ids = ids.slice(0, IG_MAX_PHOTOS);
  await prisma.instagramPost.update({ where: { id: postId }, data: { photoIds: ids, coverId } });
  await deleteIgPhotos([...(madeCover ? [madeCover] : []), ...dropped]);
}

async function deleteIgPhotos(ids: string[]) {
  if (ids.length) await prisma.tikTokMedia.deleteMany({ where: { id: { in: ids }, kind: { in: ["ig", "igcover"] } } });
}

const isBlobUrl = (u: string) => {
  try {
    return new URL(u).hostname.endsWith(".blob.vercel-storage.com");
  } catch {
    return false;
  }
};

async function deleteVideo(url: string | null) {
  if (url && isBlobUrl(url)) await del(url).catch(() => {});
}

/** Free a post's stored files (video in Blob, its own photos / cover image). */
async function freeFiles(p: { id: string; photoIds: string[]; videoUrl: string | null; coverMediaId: string | null }) {
  await deleteVideo(p.videoUrl);
  await deleteIgPhotos([...p.photoIds, ...(p.coverMediaId ? [p.coverMediaId] : [])]);
  await prisma.instagramPost.update({ where: { id: p.id }, data: { photoIds: [], videoUrl: null, coverMediaId: null } });
}

/** "Anular" / "Remover": drop the post and its own files (covers in the pool stay). */
export async function deleteInstagramPost(id: string) {
  const p = await prisma.instagramPost.findUnique({ where: { id } });
  if (!p || p.status === "PUBLISHING") return;
  await freeFiles(p);
  await prisma.instagramPost.delete({ where: { id } });
}

export async function cancelInstagramPost(id: string) {
  const p = await prisma.instagramPost.findUnique({ where: { id } });
  if (!p || !["SCHEDULED", "FAILED", "APP"].includes(p.status)) return;
  await prisma.instagramPost.update({ where: { id }, data: { status: "CANCELLED" } });
  await freeFiles(p);
}

// ------------------------------------------------------------ reels

/** A cover image → JPEG within 1080×1920, stored as TikTokMedia kind "igcover". */
export async function saveReelCoverImage(data: Buffer): Promise<string> {
  const jpg = await sharp(data)
    .rotate()
    .resize(1080, 1920, { fit: "inside", withoutEnlargement: true })
    .flatten({ background: "#ffffff" })
    .jpeg({ quality: 90, mozjpeg: true })
    .toBuffer();
  const row = await prisma.tikTokMedia.create({
    data: { kind: "igcover", mime: "image/jpeg", data: new Uint8Array(jpg), size: jpg.length },
    select: { id: true },
  });
  return row.id;
}

export type IgReelAdded = { postId: string; scheduledAt: Date; mode: IgMode; vertical: boolean | null };

const isVertical = (w?: number | null, h?: number | null) => (w && h ? Math.abs(w / h - 9 / 16) < 0.03 : null);

async function createReel(data: {
  videoUrl: string;
  mode: IgMode;
  sourceUrl?: string | null;
  coverMediaId?: string | null;
}): Promise<{ id: string; scheduledAt: Date; mode: IgMode }> {
  const settings = await getIgSettings();
  const scheduledAt = await nextIgSlot("reel", Date.now(), settings.reelHours);
  const mode = await effectiveMode(data.mode, settings.via);
  const row = await prisma.instagramPost.create({
    data: {
      kind: "reel",
      mode,
      status: mode === "app" ? "APP" : "SCHEDULED",
      caption: settings.reelCaption,
      videoUrl: data.videoUrl,
      sourceUrl: data.sourceUrl ?? null,
      coverMediaId: data.coverMediaId ?? null,
      scheduledAt,
    },
    select: { id: true, scheduledAt: true },
  });
  return { ...row, mode };
}

/** A video the browser already put in Vercel Blob → reel in the next free reel slot. */
export async function addUploadedReel(v: { videoUrl: string; mode: IgMode; width?: number | null; height?: number | null }): Promise<IgReelAdded> {
  await ensureSchema();
  if (!isBlobUrl(v.videoUrl)) throw new Error("O vídeo não foi carregado corretamente — tenta outra vez.");
  const r = await createReel({ videoUrl: v.videoUrl, mode: v.mode });
  return { postId: r.id, scheduledAt: r.scheduledAt, mode: r.mode, vertical: isVertical(v.width, v.height) };
}

/** A video from the store's OWN TikTok → clean MP4 to Blob (+ TikTok's cover) → reel. */
export async function addReelFromTikTok(
  link: string,
  mode: IgMode,
): Promise<IgReelAdded & { duplicateOf: Date | null; otherAuthor: string | null }> {
  await ensureSchema();
  const { tiktokHandle } = await getIgSettings();
  const v = await fetchTikTokVideo(link);
  // Any account is accepted (the owner's call); a video that isn't from the
  // store's own TikTok just gets a reminder to credit / have permission.
  const author = (v.author ?? "").toLowerCase();
  const otherAuthor = author && author !== tiktokHandle ? v.author! : null;
  const dup = await prisma.instagramPost.findFirst({
    where: { kind: "reel", status: { not: "CANCELLED" }, sourceUrl: { endsWith: `/video/${v.id}` } },
    orderBy: { scheduledAt: "desc" },
    select: { scheduledAt: true },
  });
  const blob = await putBlob(`instagram/tiktok-${v.id}.mp4`, v.data, {
    contentType: v.mime,
    addRandomSuffix: true,
  });
  let coverMediaId: string | null = null;
  if (v.cover) {
    try {
      const u = new URL(v.cover);
      if (isTikTokCdnUrl(u)) {
        const res = await fetch(u, { headers: { referer: "https://www.tiktok.com/" }, signal: AbortSignal.timeout(15_000) });
        if (res.ok) coverMediaId = await saveReelCoverImage(Buffer.from(await res.arrayBuffer()));
      }
    } catch {
      /* first frame then */
    }
  }
  const r = await createReel({
    videoUrl: blob.url,
    mode,
    sourceUrl: `https://www.tiktok.com/@${v.author}/video/${v.id}`,
    coverMediaId,
  });
  return {
    postId: r.id,
    scheduledAt: r.scheduledAt,
    mode: r.mode,
    vertical: isVertical(v.width, v.height),
    duplicateOf: dup?.scheduledAt ?? null,
    otherAuthor,
  };
}

/** Cover = a moment of the video (ms) — drops an uploaded cover image. */
export async function setReelCoverOffset(id: string, ms: number) {
  const p = await prisma.instagramPost.findUnique({ where: { id }, select: { coverMediaId: true } });
  if (!p) return;
  if (p.coverMediaId) await deleteIgPhotos([p.coverMediaId]);
  await prisma.instagramPost.update({
    where: { id },
    data: { thumbOffsetMs: Math.max(0, Math.round(ms)), coverMediaId: null },
  });
}

/** Cover = an uploaded image. */
export async function setReelCoverImage(id: string, data: Buffer) {
  const p = await prisma.instagramPost.findUnique({ where: { id }, select: { coverMediaId: true, kind: true } });
  if (!p || p.kind !== "reel") throw new Error("Post não encontrado.");
  const mediaId = await saveReelCoverImage(data);
  if (p.coverMediaId) await deleteIgPhotos([p.coverMediaId]);
  await prisma.instagramPost.update({ where: { id }, data: { coverMediaId: mediaId, thumbOffsetMs: null } });
}

export async function setPostCaption(id: string, caption: string) {
  await prisma.instagramPost.updateMany({
    where: { id, status: { in: ["SCHEDULED", "FAILED", "APP"] } },
    data: { caption: caption.slice(0, 2200) },
  });
}

/** Switch a post between "publish here" and "I'll schedule it myself" (Metricool / Instagram app). */
export async function setReelMode(id: string, mode: IgMode) {
  if (mode === "auto" && !(await canPublishHere())) return;
  await prisma.instagramPost.updateMany({
    where: { id, status: { in: mode === "app" ? ["SCHEDULED", "FAILED"] : ["APP"] } },
    data: { mode, status: mode === "app" ? "APP" : "SCHEDULED", attempts: 0, error: null },
  });
}

/** New time for a post (null = next free slot of its kind). FAILED goes back to SCHEDULED; others keep their status. */
export async function rescheduleIgPost(id: string, when: Date | null): Promise<boolean> {
  const p = await prisma.instagramPost.findUnique({ where: { id } });
  if (!p || !["SCHEDULED", "FAILED", "APP", "BOOKED"].includes(p.status)) return false;
  const at = when ?? (await nextIgSlot(p.kind as IgKind, Date.now(), undefined, p.id));
  await prisma.instagramPost.update({
    where: { id },
    data: { scheduledAt: at, attempts: 0, ...(p.status === "FAILED" ? { status: "SCHEDULED", error: null } : {}) },
  });
  return true;
}

/** The owner scheduled an APP post themselves (Business Suite / Instagram app) → BOOKED; `false` undoes it. */
export async function setIgBooked(id: string, booked: boolean) {
  await prisma.instagramPost.updateMany({
    where: { id, status: booked ? "APP" : "BOOKED" },
    data: { status: booked ? "BOOKED" : "APP" },
  });
}

// ------------------------------------------------------------ publishing

async function containerStatus(token: string, id: string): Promise<string> {
  const r = await api<{ status_code?: string }>(id, token, { fields: "status_code" }, "GET");
  return r.status_code ?? "IN_PROGRESS";
}

/** Create the container(s) to publish; returns the top container id. */
async function createContainer(post: {
  kind: string;
  caption: string;
  photoIds: string[];
  videoUrl: string | null;
  coverMediaId: string | null;
  thumbOffsetMs: number | null;
}): Promise<string> {
  const { token, igUserId } = await session();
  if (post.kind === "reel") {
    if (!post.videoUrl) throw new Error("Este Reel já não tem vídeo.");
    const params: Record<string, string> = {
      media_type: "REELS",
      video_url: blobViewUrl(post.videoUrl),
      caption: post.caption,
      share_to_feed: "true",
    };
    if (post.coverMediaId) params.cover_url = mediaUrl(post.coverMediaId);
    else if (post.thumbOffsetMs != null) params.thumb_offset = String(post.thumbOffsetMs);
    return (await api<{ id: string }>(`${igUserId}/media`, token, params)).id;
  }
  const urls = post.photoIds.slice(0, IG_MAX_PHOTOS).map((id) => mediaUrl(id));
  if (!urls.length) throw new Error("Este post já não tem fotos.");
  if (urls.length === 1) {
    return (await api<{ id: string }>(`${igUserId}/media`, token, { image_url: urls[0], caption: post.caption })).id;
  }
  const children: string[] = [];
  for (const url of urls) {
    children.push((await api<{ id: string }>(`${igUserId}/media`, token, { image_url: url, is_carousel_item: "true" })).id);
  }
  // Items are usually ready at once; wait a little for any still processing.
  for (const c of children) {
    for (let i = 0; i < 10; i++) {
      const st = await containerStatus(token, c);
      if (st === "FINISHED") break;
      if (st === "ERROR" || st === "EXPIRED") throw new Error("O Instagram não conseguiu ler uma das fotos.");
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
  return (
    await api<{ id: string }>(`${igUserId}/media`, token, {
      media_type: "CAROUSEL",
      children: children.join(","),
      caption: post.caption,
    })
  ).id;
}

/** Publish a ready container; returns the media id + permalink. */
async function publishContainer(containerId: string): Promise<{ mediaId: string; permalink: string | null }> {
  const { token, igUserId } = await session();
  const { id } = await api<{ id: string }>(`${igUserId}/media_publish`, token, { creation_id: containerId });
  const link = await api<{ permalink?: string }>(id, token, { fields: "permalink" }, "GET").catch(() => ({ permalink: undefined }));
  return { mediaId: id, permalink: link.permalink ?? null };
}

/** One attempt for a claimed post (status PUBLISHING). */
async function attempt(id: string): Promise<"published" | "processing"> {
  const p = await prisma.instagramPost.findUniqueOrThrow({ where: { id } });
  const containerId = await createContainer(p);
  const { token } = await session();
  for (let i = 0; i < (p.kind === "reel" ? 14 : 10); i++) {
    const st = await containerStatus(token, containerId);
    if (st === "FINISHED") {
      const out = await publishContainer(containerId);
      await prisma.instagramPost.update({
        where: { id },
        data: { status: "PUBLISHED", containerId, mediaId: out.mediaId, permalink: out.permalink, postedAt: new Date(), error: null },
      });
      return "published";
    }
    if (st === "ERROR" || st === "EXPIRED") {
      throw new Error(
        p.kind === "reel"
          ? "O Instagram não conseguiu processar o vídeo (formato, duração 3 s–15 min, ou tamanho > 300 MB)."
          : "O Instagram não conseguiu preparar o carrossel.",
      );
    }
    await new Promise((r) => setTimeout(r, 3000));
  }
  await prisma.instagramPost.update({ where: { id }, data: { status: "PROCESSING", containerId } });
  return "processing";
}

async function failOrRetry(p: { id: string; scheduledAt: Date; attempts: number }, msg: string, counts: { failed: number }) {
  if (p.attempts >= 3 || /expirou|não está ligada/.test(msg)) {
    await prisma.instagramPost.update({ where: { id: p.id }, data: { status: "FAILED", error: msg } });
    counts.failed++;
    await notifyInstagramFailure(p, msg);
  } else {
    await prisma.instagramPost.update({ where: { id: p.id }, data: { status: "SCHEDULED", error: msg, containerId: null } });
  }
}

/** Publish what's due and follow up on what's processing. Never throws. */
const OLD_FILES = (now: number): Prisma.InstagramPostWhereInput => ({
  OR: [
    { status: "PUBLISHED", postedAt: { lt: new Date(now - 2 * 86400_000) } },
    { status: { in: ["APP", "BOOKED"] }, scheduledAt: { lt: new Date(now - 2 * 86400_000) } },
  ],
  AND: [
    { OR: [{ NOT: { photoIds: { isEmpty: true } } }, { videoUrl: { not: null } }, { coverMediaId: { not: null } }] },
    // A Reel still waiting for its YouTube Short keeps its video (up to 7 days after the slot).
    { OR: [{ ytStatus: null }, { ytStatus: { notIn: YT_PENDING } }, { scheduledAt: { lt: new Date(now - 7 * 86400_000) } }] },
  ],
});

/** Instagram keeps its own copy once published; "app" posts are done 2 days after their slot. */
async function freeOldFiles(now: number) {
  for (const o of await prisma.instagramPost.findMany({ where: OLD_FILES(now), take: 20 })) await freeFiles(o);
}

/**
 * One-off (owner, 9 Dec 2026): the standard Reel caption becomes
 * DEFAULT_IG_REEL_CAPTION, and Reels not yet out that still carry the previous
 * standard caption get it too (a caption changed by hand is left alone).
 */
const REEL_CAPTION_KEY = "ig.reelCaption.set-2026-12-09";
let reelCaptionDone = false;
export async function applyReelCaptionOnce(): Promise<void> {
  if (reelCaptionDone) return;
  await ensureSchema();
  if (!(await prisma.setting.findUnique({ where: { key: REEL_CAPTION_KEY } }))) {
    const prev = (await prisma.setting.findUnique({ where: { key: "ig.reelCaption" } }))?.value;
    await prisma.$transaction([
      prisma.instagramPost.updateMany({
        where: { kind: "reel", status: { in: ["SCHEDULED", "APP", "FAILED"] }, caption: { in: [OLD_IG_REEL_CAPTION, ...(prev ? [prev] : [])] } },
        data: { caption: DEFAULT_IG_REEL_CAPTION },
      }),
      prisma.setting.upsert({
        where: { key: "ig.reelCaption" },
        create: { key: "ig.reelCaption", value: DEFAULT_IG_REEL_CAPTION },
        update: { value: DEFAULT_IG_REEL_CAPTION },
      }),
      prisma.setting.upsert({ where: { key: REEL_CAPTION_KEY }, create: { key: REEL_CAPTION_KEY, value: new Date().toISOString() }, update: {} }),
    ]);
  }
  reelCaptionDone = true;
}

export async function runDueInstagramPosts(now = Date.now()): Promise<{ published: number; failed: number }> {
  const out = { published: 0, failed: 0 };
  try {
    await ensureSchema();
    await resetSocialQueuesOnce(); // one-off "start from zero" before anything goes out
    await applyReelCaptionOnce();
    await squareQueuedIgPhotosOnce();
    await freeOldFiles(now);
    if (!instagramConfigured()) return out;
    if (!instagramTokenMode() && !(await prisma.instagramAccount.count())) return out;

    await prisma.instagramPost.updateMany({
      where: { status: "PUBLISHING", updatedAt: { lt: new Date(now - 15 * 60_000) } },
      data: { status: "SCHEDULED", error: "Envio interrompido — a tentar de novo." },
    });

    // Containers that were still processing last time.
    for (const p of await prisma.instagramPost.findMany({ where: { status: "PROCESSING" }, take: 5 })) {
      try {
        const { token } = await session();
        const st = p.containerId ? await containerStatus(token, p.containerId) : "ERROR";
        if (st === "FINISHED") {
          const r = await publishContainer(p.containerId!);
          await prisma.instagramPost.update({
            where: { id: p.id },
            data: { status: "PUBLISHED", mediaId: r.mediaId, permalink: r.permalink, postedAt: new Date(), error: null },
          });
          out.published++;
        } else if (st !== "IN_PROGRESS" || p.updatedAt.getTime() < now - 60 * 60_000) {
          await failOrRetry(p, p.kind === "reel" ? "O Instagram não conseguiu processar o vídeo." : "O Instagram não conseguiu preparar o carrossel.", out);
        }
      } catch (e) {
        await failOrRetry(p, e instanceof Error ? e.message : String(e), out);
      }
    }

    const due = await prisma.instagramPost.findMany({
      where: { status: "SCHEDULED", scheduledAt: { lte: new Date(now) } },
      orderBy: { scheduledAt: "asc" },
      take: 2,
    });
    for (const d of due) {
      const claimed = await prisma.instagramPost.updateMany({
        where: { id: d.id, status: "SCHEDULED" },
        data: { status: "PUBLISHING", attempts: { increment: 1 } },
      });
      if (!claimed.count) continue;
      try {
        if ((await attempt(d.id)) === "published") out.published++;
      } catch (e) {
        await failOrRetry({ ...d, attempts: d.attempts + 1 }, e instanceof Error ? e.message : String(e), out);
      }
    }

  } catch (e) {
    console.error("[instagram-scheduler]", e instanceof Error ? e.message : e);
  }
  return out;
}

/** "Publicar já": move to now and run it in this request. */
export async function publishInstagramNow(id: string): Promise<void> {
  await prisma.instagramPost.updateMany({
    where: { id, status: { in: ["SCHEDULED", "FAILED"] } },
    data: { status: "SCHEDULED", scheduledAt: new Date(), attempts: 0, error: null },
  });
  await runDueInstagramPosts();
}

/** Throttled trigger for `after()` hooks (shares nothing with TikTok's lock). */
let lastLocal = 0;
export async function runInstagramIfDue(): Promise<void> {
  const now = Date.now();
  if (now - lastLocal < 30_000) return;
  lastLocal = now;
  try {
    await ensureSchema();
    const pending = await prisma.instagramPost.count({
      where: {
        OR: [
          ...(instagramConfigured() ? [{ status: "SCHEDULED", scheduledAt: { lte: new Date(now) } }, { status: "PROCESSING" }] : []),
          OLD_FILES(now),
        ],
      },
    });
    if (!pending) return;
    const claimed = await prisma.$queryRawUnsafe<{ key: string }[]>(
      `INSERT INTO "Setting" ("key", "value") VALUES ($1, $2)
       ON CONFLICT ("key") DO UPDATE SET "value" = EXCLUDED."value"
       WHERE CAST("Setting"."value" AS BIGINT) < $3
       RETURNING "key"`,
      "job.instagram.lastRun",
      String(now),
      now - 60_000,
    );
    if (!claimed.length) return;
    await runDueInstagramPosts(now);
  } catch (e) {
    console.error("[instagram-scheduler]", e instanceof Error ? e.message : e);
  }
}
