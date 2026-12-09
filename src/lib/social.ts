import "server-only";
import { getSettings, setSettings } from "./settings";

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
