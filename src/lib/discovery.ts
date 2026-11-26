import "server-only";
import { prisma } from "./prisma";
import { ensureSchema } from "./db-bootstrap";
import { aiConfigured, askWithWebSearch, extractJson } from "./claude";
import { instagramConfigured, lookupProfile } from "./instagram";
import { MAX_FOLLOWERS, MIN_FOLLOWERS, addProspects, normHandle, queueSettings, updateProspectData } from "./prospects";
import { complimentFor } from "./outreach-ai";
import { regenerateDrafts } from "./prospects";

/*
 * The discovery agent: finds football-edit Instagram pages (3k–100k followers,
 * any market; the Americas are not the focus) with Claude + web search, and —
 * when the Meta API is configured — confirms their real numbers. Pages land in
 * the CRM as "Found" with a score and a DM draft; the owner still sends every
 * DM by hand.
 */

type Candidate = {
  handle: string;
  name?: string;
  followers_estimate?: number | null;
  lang?: string;
  region?: string;
  bio?: string;
  compliment?: string;
  why?: string;
};

export type DiscoveryResult = { ok: boolean; reason?: string; found: number; added: number; skipped: number; verified: number };

export async function discoverPages(want = 25): Promise<DiscoveryResult> {
  if (!aiConfigured()) return { ok: false, reason: "ANTHROPIC_API_KEY is not set", found: 0, added: 0, skipped: 0, verified: 0 };
  await ensureSchema();
  const known = (await prisma.prospect.findMany({ select: { handle: true }, orderBy: { createdAt: "desc" }, take: 400 })).map((p) => p.handle);

  const text = await askWithWebSearch({
    maxSearches: 10,
    system:
      "You are a research assistant for a small European football-shirt store looking for Instagram partner pages. " +
      "Use web search to find real, currently active Instagram accounts that post football edits (montages, skills, goals, player edits). " +
      "Only include accounts you actually saw referenced in search results — never invent handles.",
    prompt:
      `Find up to ${want} Instagram football-edit pages with roughly ${MIN_FOLLOWERS.toLocaleString("en")}–${MAX_FOLLOWERS.toLocaleString("en")} followers.\n` +
      "- Any market, but prefer pages whose audience is in Europe, Africa, the Middle East or Asia; North and South America are not the focus.\n" +
      "- Search in several languages (English, Portuguese, Spanish, French, Italian, German, Arabic…), e.g. \"football edits instagram\", \"edits futebol instagram\", \"edits fútbol instagram\".\n" +
      "- Skip official club, league, brand or media accounts, and pages that are clearly bigger than 100k.\n" +
      `- Skip these handles (already known): ${known.slice(0, 200).join(", ") || "none"}.\n\n` +
      "For each page also write `compliment`: one short, specific, friendly line (max 15 words) about what they post, in the page's language " +
      "(European Portuguese for pt), that could open a DM. Don't invent facts.\n\n" +
      'Finish with ONLY this JSON (no prose after it): {"pages":[{"handle":"","name":"","followers_estimate":null,"lang":"en|pt|es|fr|other","region":"europe|americas|other|unknown","bio":"","compliment":"","why":""}]}',
  });
  if (!text) return { ok: false, reason: "The agent could not finish the search", found: 0, added: 0, skipped: 0, verified: 0 };
  const parsed = extractJson<{ pages?: Candidate[] }>(text);
  const pages = (parsed?.pages ?? []).filter((c) => c && typeof c.handle === "string");

  let verified = 0;
  const items = [];
  for (const c of pages) {
    const handle = normHandle(c.handle);
    if (!handle || known.includes(handle)) continue;
    const ig = await lookupProfile(handle); // real numbers when the Meta API is set up
    if (ig) verified++;
    const followers = ig?.followers ?? (typeof c.followers_estimate === "number" ? Math.round(c.followers_estimate) : null);
    // Drop pages clearly outside the range (verified numbers only — estimates can be off).
    if (ig && (ig.followers < MIN_FOLLOWERS || ig.followers > MAX_FOLLOWERS)) continue;
    const lang = ["en", "pt", "es", "fr"].includes(c.lang ?? "") ? c.lang! : "en";
    items.push({
      handle,
      name: ig?.name || c.name || "",
      bio: ig?.bio || c.bio || "",
      followers,
      engagementPct: ig?.engagementPct ?? null,
      lastPostAt: ig?.lastPostAt ?? null,
      lang,
      region: c.region === "americas" ? "americas" : c.region === "europe" ? "europe" : null,
      source: "agent" as const,
      compliment: c.compliment || null,
    });
  }
  const res = await addProspects(items);
  return { ok: true, found: pages.length, added: res.added, skipped: res.skipped, verified };
}

/** Refresh one page's numbers from Instagram (Meta API) and, with AI, its DM opening. */
export async function refreshProspect(id: string): Promise<"ok" | "notConfigured" | "notFound"> {
  await ensureSchema();
  const p = await prisma.prospect.findUnique({ where: { id } });
  if (!p) return "notFound";
  if (!instagramConfigured()) return "notConfigured";
  const ig = await lookupProfile(p.handle);
  if (!ig) return "notFound";
  await updateProspectData(id, {
    name: ig.name || p.name,
    bio: ig.bio || p.bio,
    followers: ig.followers,
    engagementPct: ig.engagementPct,
    lastPostAt: ig.lastPostAt,
  });
  if (p.stage === "found") await regenerateDrafts(id, await complimentFor({ ...p, name: ig.name, bio: ig.bio }, ig.captions));
  return "ok";
}

/**
 * Keep the pipeline stocked: when fewer pages are waiting than two days of
 * DMs, ask the agent for more. Used by the daily cron.
 */
export async function topUpPipeline(): Promise<DiscoveryResult | { ok: true; skipped: "enough" }> {
  await ensureSchema();
  const { todayCap } = await queueSettings();
  const waiting = await prisma.prospect.count({ where: { stage: "found", OR: [{ score: null }, { score: { gt: 0 } }] } });
  if (waiting >= todayCap * 2) return { ok: true, skipped: "enough" };
  return discoverPages(Math.min(40, todayCap * 2 - waiting + 5));
}
