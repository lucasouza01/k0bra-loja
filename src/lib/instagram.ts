import "server-only";

/*
 * Optional Instagram Graph API "Business Discovery" lookup: reads the public
 * numbers of a Business/Creator account (followers, bio, recent posts) through
 * the store's own Instagram Business account. Needs META_ACCESS_TOKEN and
 * META_IG_USER_ID; without them (or for personal accounts, which the API can't
 * read) it returns null and the CRM falls back to numbers typed by hand.
 */

export function instagramConfigured(): boolean {
  return !!(process.env.META_ACCESS_TOKEN && process.env.META_IG_USER_ID);
}

export type IgProfile = {
  handle: string;
  name: string;
  bio: string;
  followers: number;
  engagementPct: number | null;
  lastPostAt: Date | null;
  captions: string[];
};

type Media = { like_count?: number; comments_count?: number; timestamp?: string; caption?: string };

export async function lookupProfile(handle: string): Promise<IgProfile | null> {
  if (!instagramConfigured() || !/^[a-z0-9._]{1,30}$/.test(handle)) return null;
  const version = process.env.META_GRAPH_VERSION || "v23.0";
  const fields =
    `business_discovery.username(${handle}){username,name,biography,followers_count,` +
    `media.limit(12){like_count,comments_count,timestamp,caption}}`;
  const url = `https://graph.facebook.com/${version}/${process.env.META_IG_USER_ID}?fields=${encodeURIComponent(fields)}`;
  try {
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${process.env.META_ACCESS_TOKEN}` },
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      business_discovery?: { username: string; name?: string; biography?: string; followers_count?: number; media?: { data?: Media[] } };
    };
    const bd = json.business_discovery;
    if (!bd || typeof bd.followers_count !== "number") return null;
    const media = bd.media?.data ?? [];
    const withCounts = media.filter((m) => typeof m.like_count === "number");
    const avg = withCounts.length
      ? withCounts.reduce((s, m) => s + (m.like_count ?? 0) + (m.comments_count ?? 0), 0) / withCounts.length
      : null;
    const times = media.map((m) => (m.timestamp ? Date.parse(m.timestamp) : NaN)).filter((t) => !Number.isNaN(t));
    return {
      handle: bd.username.toLowerCase(),
      name: bd.name ?? "",
      bio: bd.biography ?? "",
      followers: bd.followers_count,
      engagementPct: avg != null && bd.followers_count > 0 ? Math.round((avg / bd.followers_count) * 1000) / 10 : null,
      lastPostAt: times.length ? new Date(Math.max(...times)) : null,
      captions: media.map((m) => m.caption ?? "").filter(Boolean).slice(0, 6),
    };
  } catch {
    return null;
  }
}
