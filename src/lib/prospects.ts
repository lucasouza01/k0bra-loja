import "server-only";
import type { Prospect, ProspectEvent } from "@prisma/client";
import { prisma } from "./prisma";
import { ensureSchema } from "./db-bootstrap";
import { getSetting, setSettings } from "./settings";
import { dmTemplate, followupTemplate } from "./outreach-text";
import { dayKey } from "@/data/affiliate";

/*
 * Outreach CRM for Instagram edit pages. The owner sends every DM by hand
 * (Instagram doesn't allow cold DMs from code); this keeps the pipeline, the
 * drafts, the timeline and the daily queue.
 */

export const PROSPECT_STAGES = [
  { key: "found", label: "Found" },
  { key: "dm_sent", label: "DM sent" },
  { key: "followup_sent", label: "Follow-up sent" },
  { key: "replied", label: "Replied" },
  { key: "negotiating", label: "Negotiating" },
  { key: "affiliate", label: "Partner" },
  { key: "declined", label: "Declined" },
  { key: "no_reply", label: "No reply" },
  { key: "paused", label: "Paused" },
] as const;
export type ProspectStage = (typeof PROSPECT_STAGES)[number]["key"];
export const STAGE_KEYS = PROSPECT_STAGES.map((s) => s.key) as string[];
export const stageLabel = (k: string) => PROSPECT_STAGES.find((s) => s.key === k)?.label ?? k;

export const FOLLOWUP_AFTER_DAYS = 5;
export const MIN_FOLLOWERS = 3_000;
export const MAX_FOLLOWERS = 100_000;

const DAY = 86_400_000;

// ------------------------------------------------------------------ parsing

/** "@page", "instagram.com/page/", "https://www.instagram.com/page?igsh=…" → "page". */
export function normHandle(raw: string): string | null {
  let s = raw.trim();
  const m = s.match(/instagram\.com\/([A-Za-z0-9._]+)/i);
  if (m) s = m[1];
  s = s.replace(/^@/, "").replace(/\/+$/, "").toLowerCase();
  if (!/^[a-z0-9._]{1,30}$/.test(s)) return null;
  if (["p", "reel", "reels", "explore", "stories", "accounts"].includes(s)) return null;
  return s;
}

/** Split a pasted blob (commas, spaces, new lines) into unique handles. */
export function parseHandles(blob: string): string[] {
  const out = new Set<string>();
  for (const part of blob.split(/[\s,;]+/)) {
    const h = part ? normHandle(part) : null;
    if (h) out.add(h);
  }
  return [...out];
}

// ------------------------------------------------------------------ heuristics

const EDIT_WORDS = /\b(edit|edits|edtz|editz|fut|futbol|fútbol|football|futebol|soccer|calcio|goal|goals|gol|golo|skills|highlights|fc|ae|aftereffects|capcut)\b/i;
const AMERICAS = /🇧🇷|🇦🇷|🇲🇽|🇺🇸|🇨🇴|🇨🇱|🇺🇾|🇵🇪|🇨🇦|🇪🇨|🇵🇾|🇻🇪|\b(brasil|brazil|brasileir[ao]|argentina|méxico|mexico|usa|mls|liga ?mx|flamengo|mengão|corinthians|palmeiras|são paulo|boca|river plate|colombia|chile|uruguay|peru)\b/i;
const BR_PT = /\b(você|vocês|time do|seguidor(es)? do|ta ligado|tá|valeu|mano|parça|torcedor)\b/i;

/** Best guess of a page's language from its bio / captions / messages. */
export function detectLang(text: string): "en" | "pt" | "es" | "fr" {
  const t = ` ${text.toLowerCase()} `;
  const count = (re: RegExp) => (t.match(re) ?? []).length;
  const score = {
    pt: count(/\b(não|nao|você|sim|olá|ola|obrigad[oa]|é|eu|tu|de|do|da|que|com|para|melhor|jogador|golo|golos|futebol|seguir|camisola|como|recebo|quanto|preciso|tenho|posso)\b/g) + count(/[ãõ]|ção|ções/g) * 2,
    es: count(/\b(el|los|las|que|con|para|mejor|jugador|goles|fútbol|futbol|seguir|camiseta|y|hola|gracias|cómo|cuánto|necesito|tengo|puedo|sí)\b/g) + count(/[ñ¿¡]/g) * 2,
    fr: count(/\b(le|les|des|que|avec|pour|meilleur|joueur|buts|foot|suivre|maillot|et|salut|merci|bonjour|comment|combien|je|tu|est|oui)\b/g) + count(/[èêàù]|ç[aou]/g),
    en: count(/\b(the|and|best|player|goals|football|follow|for|with|daily|edits|hi|hey|thanks|how|much|need|can|yes|what|when)\b/g),
  };
  const ranked = (Object.entries(score) as [keyof typeof score, number][]).sort((a, b) => b[1] - a[1]);
  return ranked[0][1] >= 2 && ranked[0][1] > ranked[1][1] ? ranked[0][0] : "en";
}

/** "americas" when the text clearly points there, else null (unknown). */
export function detectRegion(text: string): "americas" | null {
  return AMERICAS.test(text) || BR_PT.test(text) ? "americas" : null;
}

/**
 * Rule-based fit score 0–100. Pages outside 3k–100k followers score 0.
 * Weights: engagement 45 · football-edit content 25 · posted in the last 14
 * days 20 · size sweet spot 10. Pages that look aimed at the Americas lose 25
 * (not the focus market, but not excluded).
 */
export function scoreProspect(p: Pick<Prospect, "followers" | "engagementPct" | "lastPostAt" | "region" | "bio" | "name" | "handle">): {
  score: number | null;
  note: string;
} {
  const notes: string[] = [];
  if (p.followers == null) return { score: null, note: "add follower count to score" };
  if (p.followers < MIN_FOLLOWERS || p.followers > MAX_FOLLOWERS) return { score: 0, note: "outside 3k–100k followers" };
  let s = 0;
  if (p.engagementPct != null) {
    // ~1% → 10 pts, 3% → 30, ≥4.5% → 45
    s += Math.min(45, Math.round(p.engagementPct * 10));
    notes.push(`engagement ${p.engagementPct.toFixed(1)}%`);
  } else {
    s += 15;
    notes.push("engagement unknown");
  }
  if (EDIT_WORDS.test(`${p.handle} ${p.name} ${p.bio}`)) {
    s += 25;
    notes.push("football edits");
  } else notes.push("content unclear");
  if (p.lastPostAt) {
    const days = (Date.now() - p.lastPostAt.getTime()) / DAY;
    if (days <= 14) {
      s += 20;
      notes.push("active");
    } else notes.push(`last post ${Math.round(days)}d ago`);
  } else s += 8;
  if (p.followers >= 8_000 && p.followers <= 60_000) s += 10;
  else s += 5;
  if (p.region === "americas") {
    s -= 25;
    notes.push("Americas audience");
  }
  return { score: Math.max(0, Math.min(100, s)), note: notes.join(" · ") };
}

// ------------------------------------------------------------------ writes

type ProspectInput = {
  handle: string;
  name?: string;
  bio?: string;
  followers?: number | null;
  engagementPct?: number | null;
  lastPostAt?: Date | null;
  lang?: string;
  region?: string | null;
  source?: "manual" | "agent";
  compliment?: string | null;
  scoreOverride?: { score: number; note: string } | null;
};

async function draftsFor(handle: string, lang: string, compliment?: string | null) {
  return { dmDraft: await dmTemplate(lang, handle, compliment), followupDraft: await followupTemplate(lang, handle) };
}

/** Add pages (skips ones already in the CRM). Returns how many were new. */
export async function addProspects(items: ProspectInput[]): Promise<{ added: number; skipped: number }> {
  await ensureSchema();
  let added = 0;
  let skipped = 0;
  for (const it of items) {
    const handle = normHandle(it.handle);
    if (!handle) {
      skipped++;
      continue;
    }
    if (await prisma.prospect.findUnique({ where: { handle } })) {
      skipped++;
      continue;
    }
    const text = `${it.name ?? ""} ${it.bio ?? ""}`;
    const lang = it.lang && ["en", "pt", "es", "fr"].includes(it.lang) ? it.lang : detectLang(text);
    const region = it.region ?? detectRegion(text);
    const base = {
      handle,
      name: it.name?.slice(0, 80) ?? "",
      bio: it.bio?.slice(0, 500) ?? "",
      followers: it.followers ?? null,
      engagementPct: it.engagementPct ?? null,
      lastPostAt: it.lastPostAt ?? null,
      region,
    };
    const scored = it.scoreOverride ?? scoreProspect(base);
    await prisma.prospect.create({
      data: {
        ...base,
        lang,
        score: scored.score,
        scoreNote: scored.note,
        source: it.source ?? "manual",
        ...(await draftsFor(handle, lang, it.compliment)),
        events: { create: { kind: "stage", text: it.source === "agent" ? "found by the agent" : "added" } },
      },
    });
    added++;
  }
  return { added, skipped };
}

export async function updateProspectData(
  id: string,
  data: { name?: string; bio?: string; followers?: number | null; engagementPct?: number | null; lastPostAt?: Date | null; lang?: string; region?: string | null; tags?: string[]; nextActionAt?: Date | null; dmDraft?: string; followupDraft?: string },
) {
  await ensureSchema();
  const p = await prisma.prospect.update({ where: { id }, data });
  // Re-score after data changes (unless the content is unchanged).
  const scored = scoreProspect(p);
  return prisma.prospect.update({ where: { id }, data: { score: scored.score, scoreNote: scored.note } });
}

/** Rebuild the DM + follow-up drafts in the page's language. */
export async function regenerateDrafts(id: string, compliment?: string | null) {
  await ensureSchema();
  const p = await prisma.prospect.findUnique({ where: { id } });
  if (!p) return null;
  return prisma.prospect.update({ where: { id }, data: await draftsFor(p.handle, p.lang, compliment) });
}

async function event(prospectId: string, kind: string, text = "") {
  await prisma.prospectEvent.create({ data: { prospectId, kind, text: text.slice(0, 4000) } });
}

export async function setStage(id: string, stage: string, note = "") {
  await ensureSchema();
  if (!STAGE_KEYS.includes(stage)) return;
  const before = await prisma.prospect.findUnique({ where: { id } });
  if (!before || before.stage === stage) return;
  await prisma.prospect.update({
    where: { id },
    data: { stage, ...(["declined", "no_reply", "affiliate"].includes(stage) ? { nextActionAt: null } : {}) },
  });
  await event(id, "stage", `${stageLabel(before.stage)} → ${stageLabel(stage)}${note ? ` · ${note}` : ""}`);
}

/** The owner sent the first DM by hand. */
export async function markDmSent(id: string) {
  await ensureSchema();
  const p = await prisma.prospect.findUnique({ where: { id } });
  if (!p) return;
  await prisma.prospect.update({
    where: { id },
    data: { stage: "dm_sent", dmSentAt: new Date(), nextActionAt: new Date(Date.now() + FOLLOWUP_AFTER_DAYS * DAY) },
  });
  await event(id, "dm_sent", p.dmDraft);
}

/** The owner sent the single follow-up. */
export async function markFollowupSent(id: string) {
  await ensureSchema();
  const p = await prisma.prospect.findUnique({ where: { id } });
  if (!p) return;
  await prisma.prospect.update({
    where: { id },
    data: { stage: "followup_sent", followupSentAt: new Date(), nextActionAt: new Date(Date.now() + FOLLOWUP_AFTER_DAYS * DAY) },
  });
  await event(id, "followup_sent", p.followupDraft);
}

/** Their message (pasted from Instagram). Moves a waiting page to "Replied". */
export async function logIncoming(id: string, text: string) {
  await ensureSchema();
  const p = await prisma.prospect.findUnique({ where: { id } });
  if (!p || !text.trim()) return;
  await event(id, "reply_in", text.trim());
  // Learn the page's language from how they actually write to us.
  const said = detectLang(text);
  if (said !== "en" && said !== p.lang) await prisma.prospect.update({ where: { id }, data: { lang: said } });
  const waiting = ["found", "dm_sent", "followup_sent", "no_reply"].includes(p.stage);
  await prisma.prospect.update({
    where: { id },
    data: { nextActionAt: new Date(), ...(waiting ? { stage: "replied" } : {}) },
  });
  if (waiting) await event(id, "stage", `${stageLabel(p.stage)} → Replied`);
}

/** What the owner answered. */
export async function logOutgoing(id: string, text: string) {
  await ensureSchema();
  if (!text.trim()) return;
  await event(id, "reply_out", text.trim());
  await prisma.prospect.update({ where: { id }, data: { nextActionAt: null } });
}

export async function addNote(id: string, text: string) {
  await ensureSchema();
  if (text.trim()) await event(id, "note", text.trim());
}

export async function deleteProspect(id: string) {
  await ensureSchema();
  await prisma.prospect.delete({ where: { id } });
}

/** One follow-up only: a follow-up left unanswered for 5 days becomes "No reply". */
async function expireUnanswered() {
  const cutoff = new Date(Date.now() - FOLLOWUP_AFTER_DAYS * DAY);
  const stale = await prisma.prospect.findMany({ where: { stage: "followup_sent", followupSentAt: { lte: cutoff } }, select: { id: true } });
  for (const s of stale) await setStage(s.id, "no_reply", `no answer ${FOLLOWUP_AFTER_DAYS} days after the follow-up`);
}

// ------------------------------------------------------------------ reads

export type ProspectRow = Prospect & { lastEvent: ProspectEvent | null };

export async function listProspects(filter: { stage?: string; q?: string; tag?: string } = {}): Promise<ProspectRow[]> {
  await ensureSchema();
  await expireUnanswered();
  const rows = await prisma.prospect.findMany({
    where: {
      ...(filter.stage && STAGE_KEYS.includes(filter.stage) ? { stage: filter.stage } : {}),
      ...(filter.tag ? { tags: { has: filter.tag } } : {}),
      ...(filter.q
        ? { OR: [{ handle: { contains: filter.q.toLowerCase() } }, { name: { contains: filter.q, mode: "insensitive" } }, { bio: { contains: filter.q, mode: "insensitive" } }] }
        : {}),
    },
    orderBy: [{ updatedAt: "desc" }],
    include: { events: { orderBy: { createdAt: "desc" }, take: 1 } },
    take: 1000,
  });
  return rows.map(({ events, ...p }) => ({ ...p, lastEvent: events[0] ?? null }));
}

export async function getProspect(id: string) {
  await ensureSchema();
  return prisma.prospect.findUnique({ where: { id }, include: { events: { orderBy: { createdAt: "desc" } } } });
}

export async function stageCounts(): Promise<Record<string, number>> {
  await ensureSchema();
  const g = await prisma.prospect.groupBy({ by: ["stage"], _count: { _all: true } });
  return Object.fromEntries(g.map((x) => [x.stage, x._count._all]));
}

export async function allTags(): Promise<string[]> {
  await ensureSchema();
  const rows = await prisma.prospect.findMany({ select: { tags: true } });
  return [...new Set(rows.flatMap((r) => r.tags))].sort();
}

// ------------------------------------------------------------------ daily queue

/**
 * Daily DM target with an automatic ramp: starts at 20/day and grows by 10 a
 * week up to the configured target (default 50). If the owner logs an
 * Instagram "action blocked" warning, the queue halves for 7 days.
 */
export async function queueSettings() {
  const target = Math.max(5, Math.min(200, Number((await getSetting("aff.dailyTarget")) ?? 50) || 50));
  const rampStart = (await getSetting("aff.rampStart")) ?? null;
  const blockedAt = (await getSetting("aff.blockedAt")) ?? null;
  const today = dayKey();
  const weeks = rampStart ? Math.max(0, Math.floor((Date.parse(today) - Date.parse(rampStart)) / (7 * DAY))) : 0;
  let todayCap = Math.min(target, 20 + weeks * 10);
  const blocked = blockedAt ? Date.parse(today) - Date.parse(blockedAt) < 7 * DAY : false;
  if (blocked) todayCap = Math.max(5, Math.floor(todayCap / 2));
  return { target, rampStart, blockedAt: blocked ? blockedAt : null, todayCap };
}

export async function saveQueueSettings(input: { target?: number; blocked?: boolean; clearBlock?: boolean }) {
  const entries: Record<string, string> = {};
  if (input.target != null) entries["aff.dailyTarget"] = String(Math.max(5, Math.min(200, Math.round(input.target))));
  if (input.blocked) entries["aff.blockedAt"] = dayKey();
  if (input.clearBlock) entries["aff.blockedAt"] = "";
  if (Object.keys(entries).length) await setSettings(entries);
}

/**
 * Today's queue: the best-scored "found" pages, up to today's cap. Picks are
 * stamped with today's date so the list stays stable through the day.
 */
export async function todayQueue(): Promise<{ queue: Prospect[]; cap: number; sentToday: number }> {
  await ensureSchema();
  const today = dayKey();
  const { todayCap, rampStart } = await queueSettings();
  if (!rampStart) await setSettings({ "aff.rampStart": today });
  const sentToday = await prisma.prospectEvent.count({
    where: { kind: "dm_sent", createdAt: { gte: new Date(`${today}T00:00:00Z`) } },
  });
  const already = await prisma.prospect.findMany({ where: { queuedFor: today, stage: "found" }, orderBy: { score: "desc" } });
  const room = Math.max(0, todayCap - sentToday - already.length);
  if (room > 0) {
    const pick = await prisma.prospect.findMany({
      where: { stage: "found", queuedFor: null, OR: [{ score: null }, { score: { gt: 0 } }] },
      orderBy: [{ score: { sort: "desc", nulls: "last" } }, { createdAt: "asc" }],
      take: room,
    });
    if (pick.length) {
      await prisma.prospect.updateMany({ where: { id: { in: pick.map((p) => p.id) } }, data: { queuedFor: today } });
      already.push(...pick.map((p) => ({ ...p, queuedFor: today })));
    }
  }
  return { queue: already, cap: todayCap, sentToday };
}

/** Everything needing the owner today, besides new DMs. */
export async function todayActions() {
  await ensureSchema();
  await expireUnanswered();
  const followupCutoff = new Date(Date.now() - FOLLOWUP_AFTER_DAYS * DAY);
  const [followups, waiting, due] = await Promise.all([
    prisma.prospect.findMany({ where: { stage: "dm_sent", dmSentAt: { lte: followupCutoff } }, orderBy: { dmSentAt: "asc" } }),
    prisma.prospect.findMany({
      where: { stage: { in: ["replied", "negotiating"] }, events: { some: {} } },
      include: { events: { orderBy: { createdAt: "desc" }, take: 1 } },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.prospect.findMany({
      where: { nextActionAt: { lte: new Date() }, stage: { notIn: ["dm_sent", "followup_sent", "found", "declined", "no_reply", "affiliate"] } },
      orderBy: { nextActionAt: "asc" },
    }),
  ]);
  // "Waiting for you" = their message is the latest thing in the timeline.
  const awaiting = waiting.filter((p) => p.events[0]?.kind === "reply_in");
  const awaitingIds = new Set(awaiting.map((p) => p.id));
  return { followups, awaiting, due: due.filter((p) => !awaitingIds.has(p.id)) };
}
