import "server-only";
import { randomInt } from "crypto";
import { prisma } from "./prisma";
import { ensureSchema } from "./db-bootstrap";
import { getSettings, setSettings } from "./settings";
import { lookupTikTok, isTikTokCdnUrl } from "./tiktok";

/**
 * Carousel autopilot for the TikTok Scheduler: paste a TikTok photo-carousel
 * link → its photos are stored and shuffled, a random image from the owner's
 * cover pool goes first, the fixed caption is used, and the post is scheduled
 * `interval` after the last scheduled post (default 3 h 30).
 *
 * Images are kept in the DB (TikTokMedia) and served from the verified domain
 * at /api/tiktok/media/<id>.<ext>, because TikTok photo posts only accept
 * PULL_FROM_URL from a verified URL prefix (https://www.k0bra.store/).
 */

export const DEFAULT_CAPTION = "Top 10 Retro Kits\n#footballjerseys #football #soccer #worldcup #soccershirt";
export const DEFAULT_INTERVAL_MIN = 210;
const MEDIA_BASE = "https://www.k0bra.store/api/tiktok/media";
const MAX_PHOTOS = 35; // TikTok's limit per photo post
const MAX_IMAGE_BYTES = 20 * 1024 * 1024;

export type CarouselSettings = {
  caption: string;
  intervalMin: number;
  privacy: string; // "" until the owner chooses (TikTok: no default privacy)
  allowComment: boolean;
  autoMusic: boolean;
};

export async function getCarouselSettings(): Promise<CarouselSettings> {
  const s = await getSettings();
  const interval = Number(s["tt.intervalMin"]);
  return {
    caption: s["tt.caption"] ?? DEFAULT_CAPTION,
    intervalMin: Number.isFinite(interval) && interval >= 15 ? Math.round(interval) : DEFAULT_INTERVAL_MIN,
    privacy: s["tt.privacy"] ?? "",
    allowComment: s["tt.allowComment"] === "on",
    autoMusic: s["tt.autoMusic"] !== "off",
  };
}

export async function saveCarouselSettings(v: CarouselSettings) {
  await setSettings({
    "tt.caption": v.caption.slice(0, 4000) || DEFAULT_CAPTION,
    "tt.intervalMin": String(Math.max(15, Math.round(v.intervalMin || DEFAULT_INTERVAL_MIN))),
    "tt.privacy": v.privacy,
    "tt.allowComment": v.allowComment ? "on" : "off",
    "tt.autoMusic": v.autoMusic ? "on" : "off",
  });
}

// ------------------------------------------------------------ media

function extFor(mime: string): string {
  return mime.includes("webp") ? "webp" : mime.includes("png") ? "png" : "jpg";
}

export function mediaUrl(id: string, mime = "image/jpeg"): string {
  return `${MEDIA_BASE}/${id}.${extFor(mime)}`;
}

export async function saveMedia(kind: "cover" | "slide", data: Buffer, mime: string): Promise<string> {
  await ensureSchema();
  const row = await prisma.tikTokMedia.create({
    data: { kind, mime, data: new Uint8Array(data), size: data.length },
    select: { id: true },
  });
  return row.id;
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
async function downloadTikTokImage(raw: string): Promise<{ data: Buffer; mime: string }> {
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

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ------------------------------------------------------------ scheduling

/** The next slot: last scheduled post + interval; if that's past, now + interval. */
export async function nextSlot(intervalMin: number, now = Date.now()): Promise<Date> {
  await ensureSchema();
  const last = await prisma.tikTokPost.findFirst({
    where: { status: { in: ["SCHEDULED", "UPLOADING", "PROCESSING", "PUBLISHED"] } },
    orderBy: { scheduledAt: "desc" },
    select: { scheduledAt: true },
  });
  const step = intervalMin * 60_000;
  const fromLast = last ? last.scheduledAt.getTime() + step : 0;
  return new Date(fromLast > now ? fromLast : now + step);
}

/**
 * Link → stored, shuffled photos + random cover → scheduled photo post.
 * Returns what was scheduled, for the admin to confirm.
 */
export async function scheduleCarouselFromLink(link: string): Promise<{
  postId: string;
  scheduledAt: Date;
  photos: number;
  withCover: boolean;
}> {
  const settings = await getCarouselSettings();
  if (!settings.privacy) throw new Error("Choose “Who can view” in the autopilot settings first.");

  const post = await lookupTikTok(link);
  if (post.kind !== "photo" || post.images.length === 0) {
    throw new Error("That link isn't a photo carousel (video posts can't be reused here).");
  }

  const covers = await prisma.tikTokMedia.findMany({ where: { kind: "cover" }, select: { id: true, mime: true } });
  const cover = covers.length ? covers[randomInt(covers.length)] : null;
  const room = MAX_PHOTOS - (cover ? 1 : 0);

  // Download every photo first (so a half-failed link schedules nothing).
  const downloaded: { data: Buffer; mime: string }[] = [];
  for (const img of post.images.slice(0, room)) downloaded.push(await downloadTikTokImage(img.url));

  const slideIds: string[] = [];
  for (const d of shuffle(downloaded)) slideIds.push(await saveMedia("slide", d.data, d.mime));

  const scheduledAt = await nextSlot(settings.intervalMin);
  const title = (settings.caption.split("\n")[0] || "").trim().slice(0, 90);
  const row = await prisma.tikTokPost.create({
    data: {
      kind: "photo",
      title,
      caption: settings.caption.slice(0, 4000),
      videoUrl: "",
      photoIds: cover ? [cover.id, ...slideIds] : slideIds,
      privacyLevel: settings.privacy,
      allowComment: settings.allowComment,
      autoMusic: settings.autoMusic,
      sourceUrl: link.slice(0, 500),
      scheduledAt,
    },
  });
  return { postId: row.id, scheduledAt, photos: slideIds.length + (cover ? 1 : 0), withCover: !!cover };
}

/** Public URLs (in order) of a photo post's images, for TikTok to pull. */
export async function photoUrls(ids: string[]): Promise<string[]> {
  const rows = await prisma.tikTokMedia.findMany({ where: { id: { in: ids } }, select: { id: true, mime: true } });
  const byId = new Map(rows.map((r) => [r.id, r]));
  return ids.filter((id) => byId.has(id)).map((id) => mediaUrl(id, byId.get(id)!.mime));
}

/** Delete a post's own photos (never the shared covers). */
export async function deleteSlides(ids: string[]) {
  if (!ids.length) return;
  await prisma.tikTokMedia.deleteMany({ where: { id: { in: ids }, kind: "slide" } });
}
