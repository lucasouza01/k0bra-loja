import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "crypto";
import { prisma } from "./prisma";
import { ensureSchema } from "./db-bootstrap";
import { deleteSlides, photoUrls, releaseStaleCleaning } from "./tiktok-carousel";
import { notifyTikTokFailure } from "./automations";
import { fetchBlob } from "./blob-access";
import { resetSocialQueuesOnce } from "./social";
import { streamedBody } from "./stream-upload";

/**
 * TikTok Scheduler — the store owner connects the store's TikTok account
 * (Login Kit) and schedules videos that the server publishes at the chosen
 * time with the Content Posting API (Direct Post, FILE_UPLOAD).
 *
 * Env: TIKTOK_CLIENT_KEY, TIKTOK_CLIENT_SECRET (from developers.tiktok.com —
 * Sandbox keys until the app is approved; unaudited apps can only post with
 * privacy SELF_ONLY). Tokens are AES-GCM encrypted at rest (key from
 * AUTH_SECRET). Nothing is ever posted without the owner scheduling it.
 */

const API = "https://open.tiktokapis.com";
export const TIKTOK_SCOPES = ["user.info.basic", "video.upload", "video.publish"];

/** Env values, trimmed (a stray space/newline from copy-paste breaks TikTok login). */
function clientKey(): string {
  return (process.env.TIKTOK_CLIENT_KEY ?? "").trim();
}
function clientSecret(): string {
  return (process.env.TIKTOK_CLIENT_SECRET ?? "").trim();
}

export function tiktokConfigured(): boolean {
  return !!clientKey() && !!clientSecret();
}

/** Safe-to-show summary of the client key in use (the key isn't secret; the secret is never shown). */
export function clientKeyHint(): { masked: string; length: number; hadWhitespace: boolean; sandbox: boolean } {
  const raw = process.env.TIKTOK_CLIENT_KEY ?? "";
  const k = raw.trim();
  return {
    masked: k.length > 8 ? `${k.slice(0, 4)}…${k.slice(-4)}` : k ? `${k.slice(0, 2)}…` : "(empty)",
    length: k.length,
    hadWhitespace: raw !== k || /\s/.test(k),
    sandbox: k.toLowerCase().startsWith("sb"),
  };
}

/**
 * The Redirect URI registered in the TikTok app (Login Kit). It must match
 * EXACTLY (scheme, www, path), so it's fixed here rather than derived from
 * SITE_URL (which may lack "www"). Override with TIKTOK_REDIRECT_URI if needed.
 */
export function tiktokRedirectUri(): string {
  return (process.env.TIKTOK_REDIRECT_URI || "https://www.k0bra.store/api/tiktok/callback").trim();
}

// ------------------------------------------------------------ token crypto

function key(): Buffer {
  return createHash("sha256").update(`${process.env.AUTH_SECRET || "dev-secret"}:tiktok-tokens`).digest();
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

// ------------------------------------------------------------ HTTP helpers

type TikTokError = { code?: string; message?: string; log_id?: string };

/** Plain-Portuguese next step for the TikTok errors the owner can fix. */
const HINTS: [RegExp, string][] = [
  [
    /app_version_check_failed/i,
    "A app do TikTok no telemóvel está desatualizada. Atualiza-a (App Store / Play Store), abre-a uma vez com a conta da loja e carrega em “Tentar de novo”.",
  ],
  [/picture_size_check_failed/i, "Uma foto é grande demais para o TikTok — carrega em “Tentar de novo” (a loja reduz as fotos antes de enviar)."],
  [/spam_risk_too_many_pending_share/i, "Há demasiados posts à espera na tua caixa do TikTok (máx. 5 por dia). Publica ou apaga os que lá estão e tenta amanhã."],
  [/access_token_invalid|scope_not_authorized/i, "O login do TikTok já não é válido — liga a conta outra vez no topo desta aba."],
];

export function tiktokHint(text: string): string {
  const h = HINTS.find(([re]) => re.test(text));
  return h ? `${h[1]} (${text})` : text;
}

async function apiJson<T>(path: string, token: string, body?: unknown): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      ...(body === undefined ? {} : { "Content-Type": "application/json; charset=UTF-8" }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });
  const json = (await res.json().catch(() => ({}))) as { data?: T; error?: TikTokError };
  if (!res.ok || (json.error?.code && json.error.code !== "ok")) {
    throw new Error(tiktokHint(`TikTok ${json.error?.code ?? res.status}: ${json.error?.message ?? res.statusText}`));
  }
  return json.data as T;
}

async function tokenRequest(params: Record<string, string>) {
  const res = await fetch(`${API}/v2/oauth/token/`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", "Cache-Control": "no-cache" },
    body: new URLSearchParams({
      client_key: clientKey(),
      client_secret: clientSecret(),
      ...params,
    }),
    cache: "no-store",
  });
  const json = (await res.json().catch(() => ({}))) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    refresh_expires_in?: number;
    open_id?: string;
    scope?: string;
    error?: string;
    error_description?: string;
  };
  if (!res.ok || !json.access_token) {
    throw new Error(`TikTok token: ${json.error ?? res.status} ${json.error_description ?? ""}`.trim());
  }
  return json as Required<Pick<typeof json, "access_token" | "refresh_token" | "expires_in" | "refresh_expires_in" | "open_id">> & {
    scope?: string;
  };
}

// ------------------------------------------------------------ OAuth

export function authorizeUrl(state: string): string {
  const q = new URLSearchParams({
    client_key: clientKey(),
    scope: TIKTOK_SCOPES.join(","),
    response_type: "code",
    redirect_uri: tiktokRedirectUri(),
    state,
  });
  return `https://www.tiktok.com/v2/auth/authorize/?${q.toString()}`;
}

/** Exchange the OAuth code, read the profile and store (replace) the account. */
export async function connectAccount(code: string) {
  await ensureSchema();
  const t = await tokenRequest({ code, grant_type: "authorization_code", redirect_uri: tiktokRedirectUri() });
  let displayName = "";
  let avatarUrl: string | null = null;
  try {
    const info = await apiJson<{ user?: { display_name?: string; avatar_url?: string } }>(
      "/v2/user/info/?fields=open_id,avatar_url,display_name",
      t.access_token,
    );
    displayName = info.user?.display_name ?? "";
    avatarUrl = info.user?.avatar_url ?? null;
  } catch {
    /* profile is cosmetic */
  }
  const now = Date.now();
  const data = {
    displayName,
    avatarUrl,
    accessToken: seal(t.access_token),
    refreshToken: seal(t.refresh_token),
    accessExpiresAt: new Date(now + t.expires_in * 1000),
    refreshExpiresAt: new Date(now + t.refresh_expires_in * 1000),
    scope: t.scope ?? "",
  };
  // One store account: replace any other.
  await prisma.tikTokAccount.deleteMany({ where: { openId: { not: t.open_id } } });
  await prisma.tikTokAccount.upsert({ where: { openId: t.open_id }, create: { openId: t.open_id, ...data }, update: data });
}

export async function getAccount() {
  await ensureSchema();
  return prisma.tikTokAccount.findFirst();
}

export async function disconnectAccount() {
  const acc = await getAccount();
  if (!acc) return;
  try {
    await fetch(`${API}/v2/oauth/revoke/`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_key: clientKey(),
        client_secret: clientSecret(),
        token: unseal(acc.accessToken),
      }),
    });
  } catch {
    /* best effort */
  }
  await prisma.tikTokAccount.delete({ where: { id: acc.id } });
}

/** A valid access token, refreshed when it expires within 5 minutes. */
async function accessToken(): Promise<string> {
  const acc = await getAccount();
  if (!acc) throw new Error("No TikTok account connected.");
  if (acc.accessExpiresAt.getTime() - Date.now() > 5 * 60_000) return unseal(acc.accessToken);
  if (acc.refreshExpiresAt.getTime() <= Date.now()) throw new Error("TikTok login expired — reconnect the account.");
  const t = await tokenRequest({ grant_type: "refresh_token", refresh_token: unseal(acc.refreshToken) });
  const now = Date.now();
  await prisma.tikTokAccount.update({
    where: { id: acc.id },
    data: {
      accessToken: seal(t.access_token),
      refreshToken: seal(t.refresh_token),
      accessExpiresAt: new Date(now + t.expires_in * 1000),
      refreshExpiresAt: new Date(now + t.refresh_expires_in * 1000),
    },
  });
  return t.access_token;
}

// ------------------------------------------------------------ creator info

export type CreatorInfo = {
  nickname: string;
  username: string;
  avatarUrl: string | null;
  privacyOptions: string[];
  commentDisabled: boolean;
  duetDisabled: boolean;
  stitchDisabled: boolean;
  maxDurationSec: number;
};

/** Must be read before every post (TikTok's rule) — what this account allows. */
export async function getCreatorInfo(): Promise<CreatorInfo> {
  const token = await accessToken();
  const d = await apiJson<{
    creator_nickname?: string;
    creator_username?: string;
    creator_avatar_url?: string;
    privacy_level_options?: string[];
    comment_disabled?: boolean;
    duet_disabled?: boolean;
    stitch_disabled?: boolean;
    max_video_post_duration_sec?: number;
  }>("/v2/post/publish/creator_info/query/", token, {});
  return {
    nickname: d.creator_nickname ?? "",
    username: d.creator_username ?? "",
    avatarUrl: d.creator_avatar_url ?? null,
    privacyOptions: d.privacy_level_options ?? [],
    commentDisabled: !!d.comment_disabled,
    duetDisabled: !!d.duet_disabled,
    stitchDisabled: !!d.stitch_disabled,
    maxDurationSec: d.max_video_post_duration_sec ?? 600,
  };
}

let creatorCache: { at: number; value: CreatorInfo } | null = null;

/**
 * For SHOWING the account in the admin only (name, privacy options): cached
 * 10 min per instance so the tab doesn't wait for TikTok on every load.
 * Publishing still calls getCreatorInfo() fresh before every post.
 */
export async function getCreatorInfoForDisplay(): Promise<CreatorInfo> {
  if (creatorCache && Date.now() - creatorCache.at < 10 * 60_000) return creatorCache.value;
  const value = await getCreatorInfo();
  creatorCache = { at: Date.now(), value };
  return value;
}

// ------------------------------------------------------------ publishing

/** TikTok's answer while the app isn't approved yet: no public Direct Post. */
const PRIVATE_ONLY = /unaudited_client_can_only_post_to_private_accounts|privacy_level_option_mismatch/i;
/** Set while posts go to the TikTok inbox instead (app not approved yet). */
export const INBOX_MODE_KEY = "tt.inboxModeAt";

/** The owner's choice when the account allows it, else "Only me". */
function allowedPrivacy(wanted: string, options: string[]): string {
  if (options.includes(wanted)) return wanted;
  if (options.includes("SELF_ONLY")) return "SELF_ONLY";
  throw new Error(`Privacy "${wanted}" isn't allowed for this account right now (${options.join(", ")}).`);
}

async function markInboxMode(on: boolean) {
  const value = on ? String(Date.now()) : "";
  await prisma.setting.upsert({ where: { key: INBOX_MODE_KEY }, create: { key: INBOX_MODE_KEY, value }, update: { value } });
}

/**
 * Direct Post first (published with no clicks). While TikTok hasn't approved
 * the app it refuses that for public accounts — then the post is sent to the
 * owner's TikTok inbox instead (Upload mode), where one tap publishes it with
 * any privacy. Once approved, Direct Post works again on its own.
 */
async function directOrInbox<T>(direct: () => Promise<T>, inbox: () => Promise<T>): Promise<{ out: T; inbox: boolean }> {
  try {
    const out = await direct();
    await markInboxMode(false);
    return { out, inbox: false };
  } catch (e) {
    if (!PRIVATE_ONLY.test(e instanceof Error ? e.message : "")) throw e;
    const out = await inbox();
    await markInboxMode(true);
    return { out, inbox: true };
  }
}

const MB = 1024 * 1024;

/** TikTok chunk rules: one chunk up to 64 MB; otherwise 10 MB chunks, the last absorbing the rest. */
function chunkPlan(size: number): { chunkSize: number; count: number } {
  if (size <= 64 * MB) return { chunkSize: size, count: 1 };
  const chunkSize = 10 * MB;
  return { chunkSize, count: Math.floor(size / chunkSize) };
}

async function publish(post: {
  id: string;
  caption: string;
  videoUrl: string;
  videoSize: number;
  videoType: string;
  privacyLevel: string;
  allowComment: boolean;
  allowDuet: boolean;
  allowStitch: boolean;
  brandOrganic: boolean;
  brandContent: boolean;
}): Promise<{ publishId: string; privacy: string; inbox: boolean }> {
  const token = await accessToken();
  const creator = await getCreatorInfo();
  const privacy = allowedPrivacy(post.privacyLevel, creator.privacyOptions);
  let size = post.videoSize;
  if (!size) {
    const head = await fetchBlob(post.videoUrl, { method: "HEAD", cache: "no-store" });
    size = Number(head.headers.get("content-length") || 0);
  }
  if (!size) throw new Error("Couldn't read the video file.");
  const { chunkSize, count } = chunkPlan(size);

  const source_info = { source: "FILE_UPLOAD", video_size: size, chunk_size: chunkSize, total_chunk_count: count };
  type Init = { publish_id: string; upload_url: string };
  const { out: init, inbox } = await directOrInbox(
    () =>
      apiJson<Init>("/v2/post/publish/video/init/", token, {
        post_info: {
          title: post.caption.slice(0, 2200),
          privacy_level: privacy,
          disable_comment: !post.allowComment || creator.commentDisabled,
          disable_duet: !post.allowDuet || creator.duetDisabled,
          disable_stitch: !post.allowStitch || creator.stitchDisabled,
          video_cover_timestamp_ms: 1000,
          brand_organic_toggle: post.brandOrganic,
          brand_content_toggle: post.brandContent,
        },
        source_info,
      }),
    () => apiJson<Init>("/v2/post/publish/inbox/video/init/", token, { source_info }),
  );

  await prisma.tikTokPost.update({ where: { id: post.id }, data: { publishId: init.publish_id } });

  for (let i = 0; i < count; i++) {
    const start = i * chunkSize;
    const end = i === count - 1 ? size - 1 : start + chunkSize - 1;
    const part = await fetchBlob(post.videoUrl, { headers: { Range: `bytes=${start}-${end}` }, cache: "no-store" });
    if (!part.ok || !part.body) throw new Error(`Couldn't read the video (part ${i + 1}).`);
    // Streamed: a 64 MB part never sits in memory (Cloudflare Workers: 128 MB).
    const put = await fetch(init.upload_url, {
      method: "PUT",
      ...streamedBody(part.body, end - start + 1, {
        "Content-Type": post.videoType || "video/mp4",
        "Content-Range": `bytes ${start}-${end}/${size}`,
      }),
    });
    if (!put.ok) throw new Error(`Upload to TikTok failed (part ${i + 1}: HTTP ${put.status}).`);
  }
  return { publishId: init.publish_id, privacy, inbox };
}

/**
 * Photo (carousel) post: Direct Post with PULL_FROM_URL — TikTok fetches the
 * images from our verified domain (/api/tiktok/media/…). Title = first caption
 * line (≤90), description = the whole caption (hashtags included).
 */
async function publishPhoto(post: {
  title: string;
  caption: string;
  photoIds: string[];
  privacyLevel: string;
  allowComment: boolean;
  autoMusic: boolean;
  brandOrganic: boolean;
  brandContent: boolean;
}, forceInbox = false): Promise<{ publishId: string; privacy: string; inbox: boolean }> {
  const token = await accessToken();
  const creator = await getCreatorInfo();
  const privacy = allowedPrivacy(post.privacyLevel, creator.privacyOptions);
  const urls = await photoUrls(post.photoIds);
  if (!urls.length) throw new Error("This carousel has no photos left.");
  const title = (post.title || post.caption.split("\n")[0] || "").slice(0, 90);
  const description = post.caption.slice(0, 4000);
  const source_info = { source: "PULL_FROM_URL", photo_cover_index: 0, photo_images: urls.slice(0, 35) };
  const toInbox = () =>
    apiJson<{ publish_id: string }>("/v2/post/publish/content/init/", token, {
      post_info: { title, description },
      source_info,
      post_mode: "MEDIA_UPLOAD",
      media_type: "PHOTO",
    });
  if (forceInbox) return { publishId: (await toInbox()).publish_id, privacy, inbox: true };
  const { out: init, inbox } = await directOrInbox(
    () =>
      apiJson<{ publish_id: string }>("/v2/post/publish/content/init/", token, {
        post_info: {
          title,
          description,
          privacy_level: privacy,
          disable_comment: !post.allowComment || creator.commentDisabled,
          auto_add_music: post.autoMusic,
          brand_organic_toggle: post.brandOrganic,
          brand_content_toggle: post.brandContent,
        },
        source_info,
        post_mode: "DIRECT_POST",
        media_type: "PHOTO",
      }),
    toInbox,
  );
  return { publishId: init.publish_id, privacy, inbox };
}

async function fetchStatus(publishId: string) {
  const token = await accessToken();
  return apiJson<{ status?: string; fail_reason?: string; publicaly_available_post_id?: (string | number)[] }>(
    "/v2/post/publish/status/fetch/",
    token,
    { publish_id: publishId },
  );
}

/**
 * Publish what's due and follow up on what's processing. Called by the cron
 * endpoint and after admin/storefront requests (throttled). Never throws.
 */
export async function runDueTikTokPosts(now = Date.now()): Promise<{ published: number; failed: number; started: number }> {
  const out = { published: 0, failed: 0, started: 0 };
  await resetSocialQueuesOnce().catch(() => {}); // one-off "start from zero" before anything goes out
  if (!tiktokConfigured()) return out;
  await ensureSchema();
  if (!(await prisma.tikTokAccount.count())) return out;

  await releaseStaleCleaning();
  // A run that died mid-upload: give it back to the queue.
  await prisma.tikTokPost.updateMany({
    where: { status: "UPLOADING", updatedAt: { lt: new Date(now - 15 * 60_000) } },
    data: { status: "SCHEDULED", error: "Upload interrupted — retrying." },
  });

  // "Só preparar" mode: posts are downloaded for another app (e.g. Metricool), never sent from here.
  const manual = (await prisma.setting.findUnique({ where: { key: "tt.mode" } }))?.value === "manual";
  const due = manual ? [] : await prisma.tikTokPost.findMany({
    where: { status: "SCHEDULED", scheduledAt: { lte: new Date(now) } },
    orderBy: { scheduledAt: "asc" },
    take: 2,
  });
  for (const p of due) {
    const claimed = await prisma.tikTokPost.updateMany({ where: { id: p.id, status: "SCHEDULED" }, data: { status: "UPLOADING" } });
    if (!claimed.count) continue;
    try {
      const { publishId, privacy, inbox } = p.kind === "photo" ? await publishPhoto(p) : await publish(p);
      await prisma.tikTokPost.update({
        where: { id: p.id },
        data: { status: "PROCESSING", publishId, privacyLevel: inbox ? p.privacyLevel : privacy, error: null },
      });
      out.started++;
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      const attempts = p.attempts + 1;
      await prisma.tikTokPost.update({
        where: { id: p.id },
        data: attempts >= 3 ? { status: "FAILED", error: msg, attempts } : { status: "SCHEDULED", error: msg, attempts },
      });
      if (attempts >= 3) {
        out.failed++;
        await notifyTikTokFailure(p, msg);
      }
    }
  }

  const processing = await prisma.tikTokPost.findMany({ where: { status: "PROCESSING", publishId: { not: null } }, take: 10 });
  for (const p of processing) {
    try {
      const s = await fetchStatus(p.publishId!);
      if (s.status === "PUBLISH_COMPLETE") {
        await prisma.tikTokPost.update({
          where: { id: p.id },
          data: { status: "PUBLISHED", postedAt: new Date(), postId: s.publicaly_available_post_id?.[0]?.toString() ?? null, error: null },
        });
        out.published++;
      } else if (s.status === "SEND_TO_USER_INBOX") {
        // In the owner's TikTok inbox: one tap in the app publishes it.
        await prisma.tikTokPost.update({ where: { id: p.id }, data: { status: "INBOX", postedAt: new Date(), error: null } });
        out.published++;
      } else if (s.status === "FAILED") {
        const reason = tiktokHint(s.fail_reason ?? "TikTok rejected the post.");
        await prisma.tikTokPost.update({ where: { id: p.id }, data: { status: "FAILED", error: reason } });
        await notifyTikTokFailure(p, reason);
        out.failed++;
      } else if (now - p.updatedAt.getTime() > 3 * 60 * 60_000) {
        const reason = `Still ${s.status ?? "processing"} after 3 h.`;
        await prisma.tikTokPost.update({ where: { id: p.id }, data: { status: "FAILED", error: reason } });
        await notifyTikTokFailure(p, reason);
        out.failed++;
      }
    } catch (e) {
      await prisma.tikTokPost.update({ where: { id: p.id }, data: { error: e instanceof Error ? e.message : String(e) } });
    }
  }
  // Inbox posts: notice when the owner has published them from the app.
  const waiting = await prisma.tikTokPost.findMany({
    where: { status: "INBOX", publishId: { not: null }, postedAt: { gt: new Date(now - 3 * 86_400_000) } },
    orderBy: { postedAt: "desc" },
    take: 8,
  });
  for (const p of waiting) {
    try {
      const s = await fetchStatus(p.publishId!);
      if (s.status === "PUBLISH_COMPLETE") {
        await prisma.tikTokPost.update({
          where: { id: p.id },
          data: { status: "PUBLISHED", postedAt: new Date(), postId: s.publicaly_available_post_id?.[0]?.toString() ?? null },
        });
      }
    } catch {
      /* try again next run */
    }
  }

  // Housekeeping: a published carousel's own photos aren't needed after 3 days.
  const old = await prisma.tikTokPost.findMany({
    where: { kind: "photo", status: { in: ["PUBLISHED", "INBOX", "EXPORTED", "BOOKED"] }, postedAt: { lt: new Date(now - 3 * 86_400_000) } },
    select: { id: true, photoIds: true },
    orderBy: { postedAt: "desc" }, // cleaned ones keep 1 id; the newest old ones are the uncleaned
    take: 20,
  });
  for (const o of old.filter((p) => p.photoIds.length > 1)) {
    await deleteSlides(o.photoIds);
    // Keep the cover's id (covers are never deleted) so the cover rotation
    // still knows which cover this post used.
    await prisma.tikTokPost.update({ where: { id: o.id }, data: { photoIds: o.photoIds.slice(0, 1) } });
  }
  return out;
}

/**
 * "Rascunhos já": send one carousel straight to the owner's TikTok inbox
 * (Upload mode — the owner finishes and publishes it in the app). Waits up to
 * ~25 s for TikTok to confirm it arrived.
 */
export async function sendToDraftsNow(id: string): Promise<"inbox" | "processing"> {
  // SCHEDULED, or already downloaded for TikTok Studio but sent to TikTok after all.
  const claimed = await prisma.tikTokPost.updateMany({ where: { id, status: { in: ["SCHEDULED", "EXPORTED"] } }, data: { status: "UPLOADING" } });
  if (!claimed.count) throw new Error("Este post já não está na fila.");
  const p = await prisma.tikTokPost.findUniqueOrThrow({ where: { id } });
  try {
    const { publishId } = await publishPhoto(p, true);
    await prisma.tikTokPost.update({ where: { id }, data: { status: "PROCESSING", publishId, error: null } });
    for (let i = 0; i < 8; i++) {
      await new Promise((r) => setTimeout(r, 3000));
      const st = await fetchStatus(publishId).catch(() => null);
      if (st?.status === "SEND_TO_USER_INBOX" || st?.status === "PUBLISH_COMPLETE") {
        await prisma.tikTokPost.update({ where: { id }, data: { status: "INBOX", postedAt: new Date(), error: null } });
        return "inbox";
      }
      if (st?.status === "FAILED") throw new Error(tiktokHint(`O TikTok recusou: ${st.fail_reason ?? "sem motivo"}`));
    }
    return "processing"; // the queue run will finish following it
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    await prisma.tikTokPost.update({ where: { id }, data: { status: "FAILED", error: msg } });
    throw new Error(msg);
  }
}

/** Throttled trigger for `after()` hooks: at most once a minute across instances. */
let lastLocal = 0;
export async function runTikTokIfDue(): Promise<void> {
  const now = Date.now();
  if (now - lastLocal < 30_000) return;
  lastLocal = now;
  try {
    if (!tiktokConfigured()) return;
    await ensureSchema();
    const pending = await prisma.tikTokPost.count({
      where: { OR: [{ status: "SCHEDULED", scheduledAt: { lte: new Date(now) } }, { status: { in: ["PROCESSING", "UPLOADING"] } }] },
    });
    if (!pending) return;
    const claimed = await prisma.$queryRawUnsafe<{ key: string }[]>(
      `INSERT INTO "Setting" ("key", "value") VALUES ($1, $2)
       ON CONFLICT ("key") DO UPDATE SET "value" = EXCLUDED."value"
       WHERE CAST("Setting"."value" AS BIGINT) < $3
       RETURNING "key"`,
      "job.tiktok.lastRun",
      String(now),
      now - 60_000,
    );
    if (!claimed.length) return;
    await runDueTikTokPosts(now);
  } catch (e) {
    console.error("[tiktok-scheduler]", e instanceof Error ? e.message : e);
  }
}

export const PRIVACY_LABELS: Record<string, string> = {
  PUBLIC_TO_EVERYONE: "Todos",
  MUTUAL_FOLLOW_FRIENDS: "Amigos",
  FOLLOWER_OF_CREATOR: "Seguidores",
  SELF_ONLY: "Só eu",
};

export const CRON_SEEN_KEY = "job.tiktok.cronSeenAt";
