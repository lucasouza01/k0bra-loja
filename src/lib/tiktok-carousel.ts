import "server-only";
import { randomInt } from "crypto";
import sharp from "sharp";
import { prisma } from "./prisma";
import { ensureSchema } from "./db-bootstrap";
import { getSettings, setSettings } from "./settings";
import { lookupTikTok, isTikTokCdnUrl } from "./tiktok";
import { BUNDLED_COVERS } from "@/data/tiktok-covers";

/**
 * Carousel autopilot for the TikTok Scheduler: paste a TikTok photo-carousel
 * link → its photos are stored and shuffled, a random image from the owner's
 * cover pool goes first, the fixed caption is used, and the post is scheduled
 * in the next free 3-hour slot (8 a day; a cancelled post's gap is filled first).
 *
 * Images are kept in the DB (TikTokMedia) and served from the verified domain
 * at /api/tiktok/media/<id>.<ext>, because TikTok photo posts only accept
 * PULL_FROM_URL from a verified URL prefix (https://www.k0bra.store/).
 */

export const DEFAULT_CAPTION = "Top 10 Retro Kits\n#footballjerseys #football #soccer #worldcup #soccershirt";
/** 5 carousels a day at fixed Lisbon hours (editable in Definições, `tt.hours`). */
export const DEFAULT_TT_HOURS = [10, 13, 16, 19, 22];
export const TT_PER_DAY_MAX = 5;
export const DEFAULT_PRIVACY = "PUBLIC_TO_EVERYONE";
const MEDIA_BASE = "https://www.k0bra.store/api/tiktok/media";
const MAX_PHOTOS = 35; // TikTok's limit per photo post
/** Owner (Dec 2026): a carousel with more than 12 photos (our cover not counted) keeps only 10; the rest are dropped. */
const BIG_CAROUSEL = 12;
const BIG_KEEP = 10;
export const photoCap = (available: number) => (available > BIG_CAROUSEL ? BIG_KEEP : MAX_PHOTOS - 1);
const MAX_IMAGE_BYTES = 20 * 1024 * 1024;

export type CarouselSettings = {
  caption: string;
  privacy: string; // the owner's choice; defaults to everyone (falls back to "Only me" while TikTok hasn't approved the app)
  allowComment: boolean;
  autoMusic: boolean;
  /** "inbox": the store sends each post to the TikTok inbox (1 tap); "manual": only prepared — downloaded for Metricool & co. */
  mode: "inbox" | "manual";
  /** Daily slots (Lisbon hours), at most 5 → 5 carousels a day. */
  hours: number[];
};

/** "10, 13, 16" → always EXACTLY 5 distinct hours (the typed ones first, topped up from the defaults). */
export function parseTtHours(v: string | undefined): number[] {
  const typed = [...new Set((v ?? "").split(/[^0-9]+/).filter(Boolean).map(Number))]
    .filter((h) => Number.isInteger(h) && h >= 0 && h <= 23)
    .sort((a, b) => a - b)
    .slice(0, TT_PER_DAY_MAX);
  for (const h of [...DEFAULT_TT_HOURS, ...Array.from({ length: 24 }, (_, i) => i)]) {
    if (typed.length >= TT_PER_DAY_MAX) break;
    if (!typed.includes(h)) typed.push(h);
  }
  return typed.sort((a, b) => a - b);
}

export async function getCarouselSettings(): Promise<CarouselSettings> {
  const s = await getSettings();
  return {
    caption: s["tt.caption"] ?? DEFAULT_CAPTION,
    privacy: s["tt.privacy"] || DEFAULT_PRIVACY,
    allowComment: s["tt.allowComment"] !== "off",
    autoMusic: s["tt.autoMusic"] !== "off",
    mode: s["tt.mode"] === "manual" ? "manual" : "inbox",
    hours: parseTtHours(s["tt.hours"]),
  };
}

export async function saveCarouselSettings(v: CarouselSettings) {
  await setSettings({
    "tt.caption": v.caption.slice(0, 4000) || DEFAULT_CAPTION,
    "tt.privacy": v.privacy || DEFAULT_PRIVACY,
    "tt.allowComment": v.allowComment ? "on" : "off",
    "tt.autoMusic": v.autoMusic ? "on" : "off",
    "tt.mode": v.mode,
    "tt.hours": v.hours.join(","),
  });
}

// ------------------------------------------------------------ media

function extFor(mime: string): string {
  return mime.includes("webp") ? "webp" : mime.includes("png") ? "png" : "jpg";
}

export function mediaUrl(id: string, mime = "image/jpeg"): string {
  return `${MEDIA_BASE}/${id}.${extFor(mime)}`;
}

/**
 * TikTok photo posts only take JPEG/WebP of at most 1080p and at least 360 px a
 * side (else `picture_size_check_failed`). Fit portrait images inside
 * 1080×1920 (landscape inside 1920×1080), lift tiny ones to 360 px, apply the
 * EXIF rotation and drop all metadata. Returns null when it already fits.
 */
const MAX_SHORT = 1080;
const MAX_LONG = 1920;
const MIN_SIDE = 360;

async function fitForTikTok(data: Buffer, mime: string): Promise<Buffer | null> {
  try {
    return await fitImage(data, mime);
  } catch {
    // An image sharp can't read (e.g. HEIC): send JPEG/WebP as-is, refuse the rest.
    if (/jpe?g|webp/i.test(mime)) return null;
    throw new Error("Uma das fotos está num formato que o TikTok não aceita (só JPEG/WebP).");
  }
}

async function fitImage(data: Buffer, mime: string): Promise<Buffer | null> {
  const meta = await sharp(data).metadata();
  const rotated = (meta.orientation ?? 1) >= 5;
  const w = (rotated ? meta.height : meta.width) ?? 0;
  const h = (rotated ? meta.width : meta.height) ?? 0;
  const short = Math.min(w, h);
  const long = Math.max(w, h);
  const okFormat = /jpe?g/i.test(mime) && meta.format === "jpeg";
  if (okFormat && short >= MIN_SIDE && short <= MAX_SHORT && long <= MAX_LONG && (meta.orientation ?? 1) === 1) return null;

  const portrait = h >= w;
  let img = sharp(data).rotate();
  if (short < MIN_SIDE) {
    img = img.resize(portrait ? { width: MIN_SIDE } : { height: MIN_SIDE });
  } else {
    img = img.resize({
      width: portrait ? MAX_SHORT : MAX_LONG,
      height: portrait ? MAX_LONG : MAX_SHORT,
      fit: "inside",
      withoutEnlargement: true,
    });
  }
  return img.flatten({ background: "#ffffff" }).jpeg({ quality: 90, mozjpeg: true }).toBuffer();
}

export async function saveMedia(kind: "cover" | "slide", input: Buffer, inputMime: string): Promise<string> {
  await ensureSchema();
  const fitted = await fitForTikTok(input, inputMime);
  const data = fitted ?? input;
  const mime = fitted ? "image/jpeg" : inputMime;
  const row = await prisma.tikTokMedia.create({
    data: { kind, mime, data: new Uint8Array(data), size: data.length },
    select: { id: true },
  });
  return row.id;
}

/**
 * Import covers shipped in public/tiktok-covers/ into the pool, once each
 * (a Setting row per file is claimed first, so it never runs twice — and a
 * cover removed in the admin stays removed). Never throws.
 */
let coversImported = false; // this instance already saw every bundled cover claimed → skip the query

export async function importBundledCovers(): Promise<number> {
  if (coversImported) return 0;
  let added = 0;
  try {
    await ensureSchema();
    const keys = BUNDLED_COVERS.map((n) => `tt.cover.${n}`);
    const done = new Set((await prisma.setting.findMany({ where: { key: { in: keys } }, select: { key: true } })).map((r) => r.key));
    if (done.size === keys.length) {
      coversImported = true;
      return 0;
    }
    for (const name of BUNDLED_COVERS) {
      const key = `tt.cover.${name}`;
      if (done.has(key)) continue;
      try {
        await prisma.setting.create({ data: { key, value: "importing" } });
      } catch {
        continue; // another request is importing it
      }
      try {
        const res = await fetch(`https://www.k0bra.store/tiktok-covers/${encodeURIComponent(name)}`, { cache: "no-store" });
        const mime = (res.headers.get("content-type") ?? "").split(";")[0].trim();
        if (!res.ok || !/^image\/(jpeg|webp)$/.test(mime)) throw new Error(`HTTP ${res.status} ${mime}`);
        const id = await saveMedia("cover", Buffer.from(await res.arrayBuffer()), mime);
        await prisma.setting.update({ where: { key }, data: { value: id } });
        added++;
      } catch (e) {
        await prisma.setting.delete({ where: { key } }).catch(() => {}); // retry next time
        console.error("[tiktok-covers]", name, e instanceof Error ? e.message : e);
      }
    }
  } catch (e) {
    console.error("[tiktok-covers]", e instanceof Error ? e.message : e);
  }
  return added;
}

export async function listCovers() {
  await ensureSchema();
  return prisma.tikTokMedia.findMany({
    where: { kind: "cover" },
    select: { id: true, mime: true, size: true, createdAt: true },
    orderBy: { createdAt: "desc" },
  });
}

export async function deleteCover(id: string) {
  await prisma.tikTokMedia.deleteMany({ where: { id, kind: "cover" } });
}

/** Download one photo from TikTok's CDN (redirects must stay on TikTok). */
export async function downloadTikTokImage(raw: string): Promise<{ data: Buffer; mime: string }> {
  let url = new URL(raw);
  if (!isTikTokCdnUrl(url)) throw new Error("Not a TikTok image link.");
  for (let hop = 0; hop < 4; hop++) {
    const res = await fetch(url, {
      redirect: "manual",
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
      headers: {
        referer: "https://www.tiktok.com/",
        "user-agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        accept: "image/jpeg,image/webp,image/*;q=0.8",
      },
    });
    if (res.status >= 300 && res.status < 400) {
      const next = new URL(res.headers.get("location") ?? "", url);
      if (!isTikTokCdnUrl(next)) throw new Error("Image redirected outside TikTok.");
      url = next;
      continue;
    }
    if (!res.ok) throw new Error(`TikTok didn't return a photo (HTTP ${res.status}).`);
    const mime = (res.headers.get("content-type") ?? "image/jpeg").split(";")[0].trim();
    if (!mime.startsWith("image/")) throw new Error("Not an image.");
    const data = Buffer.from(await res.arrayBuffer());
    if (data.length > MAX_IMAGE_BYTES) throw new Error("A photo is larger than 20 MB.");
    return { data, mime };
  }
  throw new Error("Too many redirects for a photo.");
}

// ------------------------------------------------------------ import options

/** How a TikTok carousel's photos are taken: drop its first photo? shuffle the rest? */
/** textCover = "Capa com a escrita da 1.ª foto": TikTok's 1st photo → only its writing, on a plain canvas, as the cover (TikTok tab only). */
export type ImportOptions = { skipFirst: boolean; shuffle: boolean; textCover: boolean };

/** The last choice per tab ("tt" / "ig"), so the paste box opens as it was left. */
export async function getImportPrefs(prefix: "tt" | "ig"): Promise<ImportOptions> {
  const s = await getSettings();
  return {
    skipFirst: s[`${prefix}.skipFirst`] !== "off",
    shuffle: s[`${prefix}.shuffle`] !== "off",
    textCover: s[`${prefix}.textCover`] === "on",
  };
}

export async function saveImportPrefs(prefix: "tt" | "ig", o: ImportOptions) {
  await setSettings({
    [`${prefix}.skipFirst`]: o.skipFirst ? "on" : "off",
    [`${prefix}.shuffle`]: o.shuffle ? "on" : "off",
    [`${prefix}.textCover`]: o.textCover ? "on" : "off",
  });
}

export function asImportOptions(v: unknown): ImportOptions {
  const o = (v ?? {}) as Partial<ImportOptions>;
  return { skipFirst: o.skipFirst !== false, shuffle: o.shuffle !== false, textCover: o.textCover === true };
}

/** Apply the options to a carousel's photos: skip the first, shuffle (or keep TikTok's order), cap at `max`. */
export function pickImages<T>(images: T[], o: ImportOptions, max: number): { picked: T[]; available: number } {
  const pool = o.skipFirst ? images.slice(1) : images;
  if (!pool.length) {
    throw new Error(
      o.skipFirst
        ? "Esse carrossel só tem 1 foto — sem ela não sobra nenhuma. Desliga “Apagar a 1.ª foto” e tenta outra vez."
        : "Esse carrossel não tem fotos.",
    );
  }
  return { picked: (o.shuffle ? shuffle(pool) : pool).slice(0, max), available: pool.length };
}

export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ------------------------------------------------------------ scheduling

const LIVE = ["SCHEDULED", "UPLOADING", "PROCESSING", "INBOX", "EXPORTED", "BOOKED", "PUBLISHED"];

const lisbonDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon", year: "numeric", month: "2-digit", day: "2-digit" });
const lisbonParts = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Lisbon",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** `hour`:00 Lisbon time on the Lisbon day `key` (YYYY-MM-DD), as a UTC instant. */
export function lisbonHour(key: string, hour: number, minute = 0): Date {
  const [y, m, d] = key.split("-").map(Number);
  const guess = Date.UTC(y, m - 1, d, hour, minute);
  const p = Object.fromEntries(lisbonParts.formatToParts(new Date(guess)).map((x) => [x.type, x.value]));
  return new Date(guess - (Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute) - guess));
}

/**
 * The next free slot: the first daily hour (`tt.hours`, Lisbon) at least 5 min
 * from now that no live post holds, on a day that has fewer than its slot count
 * of posts (drafts sent "now" count too) — so never more than 5 a day.
 */
export async function nextSlot(now = Date.now(), skipId?: string): Promise<Date> {
  await ensureSchema();
  const { hours } = await getCarouselSettings();
  const live = await prisma.tikTokPost.findMany({
    where: { status: { in: LIVE }, scheduledAt: { gte: new Date(now - 36 * 3_600_000) }, ...(skipId ? { NOT: { id: skipId } } : {}) },
    select: { scheduledAt: true },
  });
  const taken = new Set(live.map((p) => p.scheduledAt.getTime()));
  const perDay = new Map<string, number>();
  for (const p of live) {
    const k = lisbonDay.format(p.scheduledAt);
    perDay.set(k, (perDay.get(k) ?? 0) + 1);
  }
  const start = new Date(`${lisbonDay.format(new Date(now))}T12:00:00Z`);
  for (let i = 0; i < 400; i++) {
    const d = new Date(start);
    d.setUTCDate(d.getUTCDate() + i);
    const key = d.toISOString().slice(0, 10);
    if ((perDay.get(key) ?? 0) >= hours.length) continue;
    for (const h of hours) {
      const t = lisbonHour(key, h);
      if (t.getTime() >= now + 5 * 60_000 && !taken.has(t.getTime())) return t;
    }
  }
  return new Date(now + 86400_000);
}

/** When the last scheduled post goes out (the queue "ends"), or null. */
/** "YYYY-MM-DDTHH:mm" read as Lisbon wall time (the admin shows every time in Lisbon). */
export function lisbonWall(v: string): Date | null {
  const m = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})/.exec(v);
  if (!m) return null;
  const t = lisbonHour(m[1], Number(m[2]), Number(m[3]));
  return Number.isNaN(t.getTime()) ? null : t;
}

export async function queueEnd(): Promise<Date | null> {
  const last = await prisma.tikTokPost.findFirst({
    where: { status: { in: ["SCHEDULED", "EXPORTED", "BOOKED"] } },
    orderBy: { scheduledAt: "desc" },
    select: { scheduledAt: true },
  });
  return last?.scheduledAt ?? null;
}

/**
 * A random cover that wasn't used recently: covers rotate through the whole
 * pool before any repeats.
 */
async function pickCover(): Promise<{ id: string; mime: string } | null> {
  await importBundledCovers();
  const covers = await prisma.tikTokMedia.findMany({ where: { kind: "cover" }, select: { id: true, mime: true } });
  if (!covers.length) return null;
  const recent = await prisma.tikTokPost.findMany({
    where: { kind: "photo", NOT: { photoIds: { isEmpty: true } } },
    orderBy: { createdAt: "desc" },
    select: { photoIds: true },
    take: Math.max(100, covers.length * 2), // enough history for a full round
  });
  // Every cover is used once before any is used again (random order each
  // round): pick among the least-used covers, never the one used last.
  const uses = new Map(covers.map((c) => [c.id, 0]));
  for (const r of recent) if (uses.has(r.photoIds[0])) uses.set(r.photoIds[0], uses.get(r.photoIds[0])! + 1);
  const last = recent.find((r) => uses.has(r.photoIds[0]))?.photoIds[0];
  const min = Math.min(...uses.values());
  let pool = covers.filter((c) => uses.get(c.id) === min && c.id !== last);
  if (!pool.length) pool = covers.filter((c) => c.id !== last);
  if (!pool.length) pool = covers;
  return pool[randomInt(pool.length)];
}

export type ScheduledCarousel = {
  postId: string;
  scheduledAt: Date;
  photos: number;
  /** Set when the same carousel was already used (scheduled anyway). */
  duplicateOf: Date | null;
};

/**
 * Link → stored, shuffled photos + a cover first → scheduled photo post.
 * Nothing is scheduled without a cover.
 */
export async function scheduleCarouselFromLink(
  link: string,
  opts: { now?: boolean; textCoverId?: string } & Partial<ImportOptions> = {},
): Promise<ScheduledCarousel> {
  const how = asImportOptions(opts);
  const settings = await getCarouselSettings();
  // "Capa com a escrita da 1.ª foto": the browser already made it (a saved slide) — it is the cover.
  const textCover = opts.textCoverId
    ? await prisma.tikTokMedia.findFirst({ where: { id: opts.textCoverId, kind: "slide" }, select: { id: true } })
    : null;
  const cover = textCover ?? (await pickCover());
  if (!cover) throw new Error("Primeiro adiciona as capas (em Definições → Capas). Nenhum post sai sem capa.");

  const post = await lookupTikTok(link);
  if (post.kind !== "photo" || post.images.length === 0) {
    throw new Error("Esse link não é um carrossel de fotos (vídeos não dá).");
  }
  const source = `https://www.tiktok.com/@${post.author || "i"}/photo/${post.id}`;
  const dup = await prisma.tikTokPost.findFirst({
    where: { kind: "photo", status: { not: "CANCELLED" }, sourceUrl: { endsWith: `/photo/${post.id}` } },
    orderBy: { scheduledAt: "desc" },
    select: { scheduledAt: true },
  });

  // Download every photo first (so a half-failed link schedules nothing).
  // Order is decided up front (TikTok's order, or shuffled), first photo dropped if asked.
  // With the text cover asked (made or not), TikTok's 1st photo itself is left out.
  const skip = how.skipFirst || how.textCover;
  const { picked } =
    skip && post.images.length === 1 && textCover
      ? { picked: [] }
      : pickImages(post.images, { ...how, skipFirst: skip }, photoCap(post.images.length - (skip ? 1 : 0)));
  const downloaded: { data: Buffer; mime: string }[] = [];
  for (const img of picked) downloaded.push(await downloadTikTokImage(img.url));

  const slideIds: string[] = [];
  for (const d of downloaded) slideIds.push(await saveMedia("slide", d.data, d.mime));

  const scheduledAt = opts.now ? new Date() : await nextSlot();
  const title = (settings.caption.split("\n")[0] || "").trim().slice(0, 90);
  const row = await prisma.tikTokPost.create({
    data: {
      kind: "photo",
      title,
      caption: settings.caption.slice(0, 4000),
      videoUrl: "",
      photoIds: [cover.id, ...slideIds],
      privacyLevel: settings.privacy,
      allowComment: settings.allowComment,
      autoMusic: settings.autoMusic,
      sourceUrl: source,
      scheduledAt,
    },
  });
  return { postId: row.id, scheduledAt, photos: slideIds.length + 1, duplicateOf: dup?.scheduledAt ?? null };
}

/** The CDN link of a TikTok carousel's 1st photo (the browser keeps only its writing for the cover). */
export async function firstTikTokPhoto(link: string): Promise<string> {
  const post = await lookupTikTok(link);
  if (post.kind !== "photo" || !post.images.length) throw new Error("Esse link não é um carrossel de fotos (vídeos não dá).");
  return post.images[0].url;
}

const CAP_KEY = "tt.cap10.2026-12-10";
let capDone = false;
/**
 * One-off (owner, 10 Dec 2026): carousels still waiting (not yet scheduled in
 * TikTok Studio) with more than 12 photos keep the cover + 10; the extra
 * photos are deleted. Claimed by a Setting, a no-op afterwards.
 */
export async function capQueuedCarouselsOnce(): Promise<void> {
  if (capDone) return;
  const claimed = await prisma.setting.createMany({ data: [{ key: CAP_KEY, value: new Date().toISOString() }], skipDuplicates: true });
  capDone = true;
  if (!claimed.count) return;
  const posts = await prisma.tikTokPost.findMany({
    where: { kind: "photo", status: { in: ["SCHEDULED", "EXPORTED"] } },
    select: { id: true, photoIds: true },
  });
  for (const p of posts) {
    const [cover, ...slides] = p.photoIds;
    if (slides.length <= BIG_CAROUSEL) continue;
    const drop = slides.slice(BIG_KEEP);
    await prisma.$transaction([
      prisma.tikTokPost.update({ where: { id: p.id }, data: { photoIds: [cover, ...slides.slice(0, BIG_KEEP)] } }),
      prisma.tikTokMedia.deleteMany({ where: { id: { in: drop }, kind: "slide" } }),
    ]);
  }
}

/** The number remover was removed (owner, Dec 2026): any post still held by it goes back to the queue. */
export async function releaseStaleCleaning(): Promise<void> {
  await prisma.tikTokPost.updateMany({
    where: { status: "CLEANING" },
    data: { status: "SCHEDULED" },
  });
}

/** Public URLs (in order) of a photo post's images, for TikTok to pull. */
export async function photoUrls(ids: string[]): Promise<string[]> {
  await fitStoredMedia(ids);
  const rows = await prisma.tikTokMedia.findMany({ where: { id: { in: ids } }, select: { id: true, mime: true } });
  const byId = new Map(rows.map((r) => [r.id, r]));
  return ids.filter((id) => byId.has(id)).map((id) => mediaUrl(id, byId.get(id)!.mime));
}

/**
 * Re-fit photos stored before the size rule existed (e.g. 1920 px covers), in
 * place, so every post — old or new — goes to TikTok within its limits.
 */
async function fitStoredMedia(ids: string[]) {
  for (const id of ids) {
    const m = await prisma.tikTokMedia.findUnique({ where: { id }, select: { data: true, mime: true } });
    if (!m) continue;
    const fitted = await fitForTikTok(Buffer.from(m.data), m.mime);
    if (fitted) {
      await prisma.tikTokMedia.update({
        where: { id },
        data: { data: new Uint8Array(fitted), mime: "image/jpeg", size: fitted.length },
      });
    }
  }
}

/** Delete a post's own photos (never the shared covers). */
export async function deleteSlides(ids: string[]) {
  if (!ids.length) return;
  await prisma.tikTokMedia.deleteMany({ where: { id: { in: ids }, kind: "slide" } });
}

/** The owner's one-tap caption pieces above the paste box (editable, `tt.captionChips`). */
export const DEFAULT_CAPTION_CHIPS = ["#footballjerseys #football #soccer #worldcup #soccershirt", "All Available in Bio 🎁🔗"];
const CAPTION_CHIPS_KEY = "tt.captionChips";

export async function getCaptionChips(): Promise<string[]> {
  const row = await prisma.setting.findUnique({ where: { key: CAPTION_CHIPS_KEY } });
  try {
    const v = JSON.parse(row?.value ?? "null");
    if (Array.isArray(v)) return DEFAULT_CAPTION_CHIPS.map((d, i) => (typeof v[i] === "string" && v[i].trim() ? v[i] : d));
  } catch {
    /* defaults */
  }
  return DEFAULT_CAPTION_CHIPS;
}

export async function saveCaptionChips(texts: string[]) {
  const value = JSON.stringify(DEFAULT_CAPTION_CHIPS.map((d, i) => String(texts[i] ?? "").trim().slice(0, 500) || d));
  await prisma.setting.upsert({ where: { key: CAPTION_CHIPS_KEY }, create: { key: CAPTION_CHIPS_KEY, value }, update: { value } });
}
