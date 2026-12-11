import "server-only";
import { del } from "@vercel/blob";
import { ensureSchema } from "./db-bootstrap";
import { prisma } from "./prisma";
import { getSettings, setSettings } from "./settings";
import { bust, TAGS } from "./cache";

/**
 * "Onde estamos" for Admin → Redes sociais: the account numbers the owner
 * types in (the networks' own stats aren't read by the store). Stored as one
 * JSON Setting. Defaults = the numbers the owner gave on 9 Dec 2026.
 */
export const STAT_KEYS = [
  "igFollowers",
  "igGoal",
  "igPosts",
  "igViews",
  "ttFollowers",
  "ttGoal",
  "ttPosts",
  "ttViews",
  "ttLikes",
  "goalDate",
] as const;
export type StatKey = (typeof STAT_KEYS)[number];
export type SocialStats = { [K in Exclude<StatKey, "goalDate">]: number | null } & { goalDate: string | null; updatedAt: string | null };

const KEY = "social.stats";
const DEFAULTS: SocialStats = {
  igFollowers: 19,
  igGoal: null,
  igPosts: 6,
  igViews: 5000,
  ttFollowers: 1566,
  ttGoal: null,
  ttPosts: 6,
  ttViews: 1500,
  ttLikes: 72,
  goalDate: null,
  updatedAt: "2026-12-09",
};

export async function getSocialStats(): Promise<SocialStats> {
  try {
    const raw = (await getSettings())[KEY];
    return raw ? { ...DEFAULTS, ...(JSON.parse(raw) as Partial<SocialStats>) } : DEFAULTS;
  } catch {
    return DEFAULTS;
  }
}

export async function saveSocialStats(v: Record<string, string>) {
  const out: Record<string, unknown> = { updatedAt: new Date().toISOString().slice(0, 10) };
  for (const k of STAT_KEYS) {
    const s = (v[k] ?? "").trim();
    if (k === "goalDate") out[k] = /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null;
    else out[k] = s === "" || !Number.isFinite(+s) ? null : Math.max(0, Math.round(+s));
  }
  await setSettings({ [KEY]: JSON.stringify(out) });
}

// ------------------------------------------------------------ one-time reset

/**
 * "Começar do zero" (owner, 9 Dec 2026): deletes every TikTok and Instagram
 * post in the store's queues once, with their own files (photos, uploaded
 * videos). The shared cover pool stays. Runs before the publishers and on the
 * Redes sociais page, so nothing old can go out first; the claim Setting makes
 * it a one-off.
 */
const RESET_KEY = "social.reset.2026-12-09";
/** Owner, 9 Dec 2026: TikTok posts are scheduled in TikTok Studio → "manual" mode once (switchable back in Definições). */
const STUDIO_KEY = "tt.mode.studio-2026-12-09";
let resetDone = false;

export async function resetSocialQueuesOnce(): Promise<void> {
  if (resetDone) return;
  await ensureSchema();
  if (!(await prisma.setting.findUnique({ where: { key: STUDIO_KEY } }))) {
    await prisma.$transaction([
      prisma.setting.upsert({ where: { key: "tt.mode" }, create: { key: "tt.mode", value: "manual" }, update: { value: "manual" } }),
      prisma.setting.upsert({ where: { key: STUDIO_KEY }, create: { key: STUDIO_KEY, value: new Date().toISOString() }, update: {} }),
    ]);
    bust(TAGS.settings);
  }
  if (await prisma.setting.findUnique({ where: { key: RESET_KEY } })) {
    resetDone = true;
    return;
  }
  const [tt, ig] = await Promise.all([
    prisma.tikTokPost.findMany({ select: { videoUrl: true } }),
    prisma.instagramPost.findMany({ select: { videoUrl: true } }),
  ]);
  const videos = [...tt, ...ig].map((p) => p.videoUrl).filter((u): u is string => !!u && /\.blob\.vercel-storage\.com/.test(u));
  if (videos.length && process.env.BLOB_READ_WRITE_TOKEN) await del(videos).catch(() => {});
  await prisma.$transaction([
    prisma.tikTokPost.deleteMany({}),
    prisma.instagramPost.deleteMany({}),
    prisma.tikTokMedia.deleteMany({ where: { kind: { in: ["slide", "ig", "igcover"] } } }),
    prisma.setting.upsert({ where: { key: RESET_KEY }, create: { key: RESET_KEY, value: new Date().toISOString() }, update: {} }),
  ]);
  resetDone = true;
}

/** A post created in the last 30 min counts as "just pasted". */
export const JUST_ADDED_MS = 30 * 60_000;
export const justAdded = (p: { createdAt: Date }, now: number) => now - p.createdAt.getTime() < JUST_ADDED_MS;

/**
 * Queue display order: posts just pasted on top (newest first), then the rest
 * by slot time — so the owner sees what they just added without scrolling.
 */
export function newestOnTop<T extends { createdAt: Date; scheduledAt: Date }>(posts: T[], now: number): T[] {
  const fresh = posts.filter((p) => justAdded(p, now)).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  return [...fresh, ...posts.filter((p) => !justAdded(p, now))];
}

// ------------------------------------------------------------ post states

/**
 * What the owner still has to do with a post — the filter used by the
 * calendar and the TikTok tab. "Postado" = published here, or scheduled by the
 * owner in TikTok Studio / the Instagram app (BOOKED) and its time has come.
 * "Agendado" = BOOKED still ahead, or the store publishes it itself.
 */
export type SocialBucket = "todo" | "booked" | "posted" | "failed";
export const BUCKETS: [SocialBucket, string][] = [
  ["todo", "Por agendar"], // not downloaded yet OR downloaded and not scheduled — one state (owner, Dec 2026)
  ["booked", "Agendado"],
  ["posted", "Postado"],
  ["failed", "Falhou"],
];
export const isBucket = (v: unknown): v is SocialBucket => BUCKETS.some(([k]) => k === v);

/** `studio` = TikTok Studio mode (SCHEDULED waits for the owner); Instagram passes false (its APP = por agendar). */
export function bucketOf(status: string, at: Date, now: number, studio: boolean): SocialBucket {
  if (status === "PUBLISHED") return "posted";
  if (status === "FAILED") return "failed";
  if (status === "BOOKED") return at.getTime() <= now ? "posted" : "booked";
  if (status === "EXPORTED" || status === "APP" || status === "INBOX") return "todo";
  if (status === "SCHEDULED" && studio) return "todo";
  return "booked"; // SCHEDULED (store publishes) / UPLOADING / PUBLISHING / PROCESSING
}

/** The same buckets as a TikTokPost query (matches bucketOf exactly). */
export function ttBucketWhere(b: SocialBucket, studio: boolean, now: number) {
  const at = new Date(now);
  switch (b) {
    case "todo":
      return { status: { in: studio ? ["SCHEDULED", "EXPORTED", "INBOX"] : ["EXPORTED", "INBOX"] } };
    case "booked":
      return {
        OR: [
          { status: "BOOKED", scheduledAt: { gt: at } },
          { status: { in: studio ? ["UPLOADING", "PROCESSING"] : ["SCHEDULED", "UPLOADING", "PROCESSING"] } },
        ],
      };
    case "posted":
      return { OR: [{ status: "PUBLISHED" }, { status: "BOOKED", scheduledAt: { lte: at } }] };
    case "failed":
      return { status: "FAILED" };
  }
}

/** The same buckets as an InstagramPost query (bucketOf with studio = false: APP = por agendar). */
export function igBucketWhere(b: SocialBucket, now: number) {
  const at = new Date(now);
  switch (b) {
    case "todo":
      return { status: "APP" };
    case "booked":
      return { OR: [{ status: "BOOKED", scheduledAt: { gt: at } }, { status: { in: ["SCHEDULED", "PUBLISHING", "PROCESSING"] } }] };
    case "posted":
      return { OR: [{ status: "PUBLISHED" }, { status: "BOOKED", scheduledAt: { lte: at } }] };
    case "failed":
      return { status: "FAILED" };
  }
}
