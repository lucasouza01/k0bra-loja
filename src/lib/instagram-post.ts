import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes, randomInt } from "crypto";
import sharp from "sharp";
import { prisma } from "./prisma";
import { ensureSchema } from "./db-bootstrap";
import { getSettings, setSettings } from "./settings";
import { lookupTikTok } from "./tiktok";
import { downloadTikTokImage, importBundledCovers, mediaUrl, shuffle } from "./tiktok-carousel";
import { notifyInstagramFailure } from "./automations";

/**
 * Instagram autopilot — the owner pastes a TikTok carousel link in Admin →
 * Instagram; the photos are cropped to 4:5, shuffled, a cover from the shared
 * cover pool goes first (≤10 items, Instagram's carousel limit) and the post
 * is scheduled into the next free daily slot (default 12h · 17h · 21h Lisbon).
 * The server publishes it with the Instagram API with Instagram Login
 * (graph.instagram.com, Content Publishing) — a real post, no app tap.
 *
 * Env: INSTAGRAM_APP_ID, INSTAGRAM_APP_SECRET (Meta app → Instagram →
 * "API setup with Instagram login"). Tokens are long-lived (60 days),
 * refreshed automatically, AES-GCM encrypted at rest (key from AUTH_SECRET).
 */

const GRAPH = "https://graph.instagram.com";
const VERSION = "v23.0";
const SCOPES = ["instagram_business_basic", "instagram_business_content_publish"];
export const IG_MAX_PHOTOS = 10; // Instagram's carousel limit (cover + 9)
const IG_W = 1080;
const IG_H = 1350; // 4:5 — the tallest ratio Instagram accepts
const DEFAULT_HOURS = [12, 17, 21];
export const DEFAULT_IG_CAPTION = "🐍 Camisolas de futebol na K0bra — link na bio.\n\n#futebol #camisolasdefutebol #football #footballshirts #k0bra";
/** Statuses that occupy a slot. */
const LIVE = ["SCHEDULED", "PUBLISHING", "PROCESSING", "PUBLISHED"];

function appId(): string {
  return (process.env.INSTAGRAM_APP_ID ?? "").trim();
}
function appSecret(): string {
  return (process.env.INSTAGRAM_APP_SECRET ?? "").trim();
}
export function instagramConfigured(): boolean {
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
  const url = `${GRAPH}/${VERSION}/${path}`;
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

export async function getInstagramAccount() {
  await ensureSchema();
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

export type IgSettings = { caption: string; hours: number[] };

export function parseHours(v: string | undefined): number[] {
  const hs = [...new Set((v ?? "").split(/[^0-9]+/).filter(Boolean).map(Number))]
    .filter((h) => Number.isInteger(h) && h >= 0 && h <= 23)
    .sort((a, b) => a - b);
  return hs.length ? hs.slice(0, 12) : DEFAULT_HOURS;
}

export async function getIgSettings(): Promise<IgSettings> {
  const s = await getSettings();
  return { caption: s["ig.caption"] ?? DEFAULT_IG_CAPTION, hours: parseHours(s["ig.hours"]) };
}

export async function saveIgSettings(v: { caption: string; hours: string }) {
  await setSettings({ "ig.caption": v.caption.slice(0, 2200), "ig.hours": parseHours(v.hours).join(",") });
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

/** First daily slot ≥ 5 min from now that no live post holds (gaps get filled first). */
export async function nextIgSlot(now = Date.now(), hours?: number[]): Promise<Date> {
  const hs = hours ?? (await getIgSettings()).hours;
  const taken = new Set(
    (
      await prisma.instagramPost.findMany({
        where: { status: { in: LIVE }, scheduledAt: { gte: new Date(now) } },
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

/** Crop/scale to 1080×1350 (4:5) JPEG, EXIF rotation applied, no metadata. */
async function toFourFive(data: Buffer): Promise<Buffer> {
  return sharp(data)
    .rotate()
    .resize(IG_W, IG_H, { fit: "cover", position: "centre" })
    .flatten({ background: "#ffffff" })
    .jpeg({ quality: 90, mozjpeg: true })
    .toBuffer();
}

async function saveIgPhoto(data: Buffer): Promise<string> {
  const jpg = await toFourFive(data);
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

export type IgScheduled = { postId: string; scheduledAt: Date; photos: number; left: number; duplicateOf: Date | null };

/** TikTok carousel link → cover + up to 9 shuffled 4:5 photos → scheduled Instagram post. */
export async function scheduleInstagramFromLink(link: string): Promise<IgScheduled> {
  await ensureSchema();
  const settings = await getIgSettings();
  const cover = await pickIgCover();
  if (!cover) throw new Error("Ainda não há capas. Adiciona-as na aba TikTok → Definições → Capas (são as mesmas).");

  const post = await lookupTikTok(link);
  if (post.kind !== "photo" || post.images.length === 0) {
    throw new Error("Esse link não é um carrossel de fotos (é um vídeo?). Cola o link de um post com fotos.");
  }
  const source = `https://www.tiktok.com/@${post.author || "i"}/photo/${post.id}`;
  const dup = await prisma.instagramPost.findFirst({
    where: { status: { not: "CANCELLED" }, sourceUrl: { endsWith: `/photo/${post.id}` } },
    orderBy: { scheduledAt: "desc" },
    select: { scheduledAt: true },
  });

  const picked = shuffle(post.images).slice(0, IG_MAX_PHOTOS - 1);
  const downloaded: Buffer[] = [];
  for (const img of picked) downloaded.push((await downloadTikTokImage(img.url)).data);

  const coverRow = await prisma.tikTokMedia.findUniqueOrThrow({ where: { id: cover.id }, select: { data: true } });
  const ids = [await saveIgPhoto(Buffer.from(coverRow.data))];
  for (const d of downloaded) ids.push(await saveIgPhoto(d));

  const scheduledAt = await nextIgSlot(Date.now(), settings.hours);
  const row = await prisma.instagramPost.create({
    data: { caption: settings.caption, photoIds: ids, coverId: cover.id, sourceUrl: source, scheduledAt },
  });
  return {
    postId: row.id,
    scheduledAt,
    photos: ids.length,
    left: Math.max(0, post.images.length - picked.length),
    duplicateOf: dup?.scheduledAt ?? null,
  };
}

async function deleteIgPhotos(ids: string[]) {
  if (ids.length) await prisma.tikTokMedia.deleteMany({ where: { id: { in: ids }, kind: "ig" } });
}

/** "Anular" / "Remover": drop the post and its own photos (covers in the pool stay). */
export async function deleteInstagramPost(id: string) {
  const p = await prisma.instagramPost.findUnique({ where: { id }, select: { photoIds: true, status: true } });
  if (!p || p.status === "PUBLISHING") return;
  await deleteIgPhotos(p.photoIds);
  await prisma.instagramPost.delete({ where: { id } });
}

// ------------------------------------------------------------ publishing

async function containerStatus(token: string, id: string): Promise<string> {
  const r = await api<{ status_code?: string }>(id, token, { fields: "status_code" }, "GET");
  return r.status_code ?? "IN_PROGRESS";
}

/** Create the item containers + the carousel container; returns the carousel container id. */
async function createContainer(post: { caption: string; photoIds: string[] }): Promise<string> {
  const { token, igUserId } = await session();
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
  for (let i = 0; i < 10; i++) {
    const st = await containerStatus(token, containerId);
    if (st === "FINISHED") {
      const out = await publishContainer(containerId);
      await prisma.instagramPost.update({
        where: { id },
        data: { status: "PUBLISHED", containerId, mediaId: out.mediaId, permalink: out.permalink, postedAt: new Date(), error: null },
      });
      return "published";
    }
    if (st === "ERROR" || st === "EXPIRED") throw new Error("O Instagram não conseguiu preparar o carrossel.");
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
export async function runDueInstagramPosts(now = Date.now()): Promise<{ published: number; failed: number }> {
  const out = { published: 0, failed: 0 };
  try {
    if (!instagramConfigured()) return out;
    await ensureSchema();
    if (!(await prisma.instagramAccount.count())) return out;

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
          await failOrRetry(p, "O Instagram não conseguiu preparar o carrossel.", out);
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

    // Housekeeping: Instagram keeps its own copy once published.
    const old = await prisma.instagramPost.findMany({
      where: { status: "PUBLISHED", postedAt: { lt: new Date(now - 2 * 86400_000) }, NOT: { photoIds: { isEmpty: true } } },
      select: { id: true, photoIds: true },
      take: 20,
    });
    for (const o of old) {
      await deleteIgPhotos(o.photoIds);
      await prisma.instagramPost.update({ where: { id: o.id }, data: { photoIds: [] } });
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
    if (!instagramConfigured()) return;
    await ensureSchema();
    const pending = await prisma.instagramPost.count({
      where: { OR: [{ status: "SCHEDULED", scheduledAt: { lte: new Date(now) } }, { status: "PROCESSING" }] },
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
