/*
 * Affiliate (revshare) programme rules + pure helpers. Client-safe: shared by
 * the admin, the partner page and the storefront ref-link capture. The money
 * logic itself lives server-side in src/lib/affiliates.ts.
 */

export const AFFILIATE = {
  /** Discount the partner's followers get with the code (%). */
  discountPct: 20,
  /** Fixed commission per paid order carrying the code (€). */
  commissionEur: 8,
  /** Days after payment before a commission is released (refund window). */
  holdDays: 14,
  /** Minimum released balance before a payout is made (€). */
  minPayoutEur: 16,
  /** Day of the month payouts are made. */
  payoutDay: 5,
  /** How long a `?ref=` link keeps the code applied in the visitor's bag. */
  refDays: 30,
} as const;

/** Business timezone for day buckets ("today", "yesterday"…). */
export const AFF_TZ = "Europe/Lisbon";

export const PAYOUT_METHODS = ["iban", "revtag", "paypal", "other"] as const;
export type PayoutMethod = (typeof PAYOUT_METHODS)[number];

/** Normalise a code the way the Discount table stores it. */
export function normCode(s: string): string {
  return s.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
}

/** YYYY-MM-DD of an instant in the business timezone. */
export function dayKey(d: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: AFF_TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

/** Shift a YYYY-MM-DD key by `n` days (calendar arithmetic, tz-free). */
export function addDays(key: string, n: number): string {
  const d = new Date(`${key}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Whole days between two keys (b − a). */
export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86_400_000);
}

/** The next payout date (YYYY-MM-DD) on or after `today`. */
export function nextPayoutDay(today: string): string {
  const [y, m, d] = today.split("-").map(Number);
  const day = String(AFFILIATE.payoutDay).padStart(2, "0");
  if (d <= AFFILIATE.payoutDay) return `${y}-${String(m).padStart(2, "0")}-${day}`;
  const ny = m === 12 ? y + 1 : y;
  const nm = m === 12 ? 1 : m + 1;
  return `${ny}-${String(nm).padStart(2, "0")}-${day}`;
}

// ---------------------------------------------------------------- performance

/** One day of affiliate activity. `commissionEur` is only sent to the admin. */
export type DailyPoint = { day: string; visits: number; orders: number; commissionEur?: number };

export const PERIODS = ["today", "yesterday", "7d", "30d", "month", "all"] as const;
export type PeriodKey = (typeof PERIODS)[number];

type Range = { from: string; to: string };

/** Current + previous (comparison) range for a period. `all` has no previous. */
export function periodRanges(period: PeriodKey, today: string, firstDay: string): { cur: Range; prev: Range | null } {
  switch (period) {
    case "today":
      return { cur: { from: today, to: today }, prev: { from: addDays(today, -1), to: addDays(today, -1) } };
    case "yesterday": {
      const y = addDays(today, -1);
      return { cur: { from: y, to: y }, prev: { from: addDays(today, -2), to: addDays(today, -2) } };
    }
    case "7d":
      return { cur: { from: addDays(today, -6), to: today }, prev: { from: addDays(today, -13), to: addDays(today, -7) } };
    case "30d":
      return { cur: { from: addDays(today, -29), to: today }, prev: { from: addDays(today, -59), to: addDays(today, -30) } };
    case "month": {
      const from = `${today.slice(0, 8)}01`;
      const len = daysBetween(from, today);
      const prevFrom = addDays(from, -1).slice(0, 8) + "01";
      return { cur: { from, to: today }, prev: { from: prevFrom, to: addDays(prevFrom, len) } };
    }
    case "all":
      return { cur: { from: firstDay < today ? firstDay : today, to: today }, prev: null };
  }
}

export type Totals = { visits: number; orders: number; commissionEur: number };

export function sumRange(series: DailyPoint[], r: Range): Totals {
  const t: Totals = { visits: 0, orders: 0, commissionEur: 0 };
  for (const p of series) {
    if (p.day < r.from || p.day > r.to) continue;
    t.visits += p.visits;
    t.orders += p.orders;
    t.commissionEur += p.commissionEur ?? 0;
  }
  return t;
}

/** Every day in a range, filled with zeros where the series has no entry. */
export function fillDays(series: DailyPoint[], r: Range): DailyPoint[] {
  const byDay = new Map(series.map((p) => [p.day, p]));
  const out: DailyPoint[] = [];
  for (let d = r.from; d <= r.to; d = addDays(d, 1)) {
    out.push(byDay.get(d) ?? { day: d, visits: 0, orders: 0, commissionEur: 0 });
    if (out.length > 3660) break; // guard
  }
  return out;
}

/** Conversion % (orders ÷ visits), or null when there were no visits. */
export function conversionPct(t: Pick<Totals, "visits" | "orders">): number | null {
  return t.visits > 0 ? (t.orders / t.visits) * 100 : null;
}

/** Relative change, rounded %, or null when there is nothing to compare. */
export function deltaPct(cur: number, prev: number): number | null {
  if (prev === 0) return cur === 0 ? 0 : null;
  return Math.round(((cur - prev) / prev) * 100);
}

// ------------------------------------------------------------- code ideas

const ABBREV: Record<string, string> = {
  edtz: "EDITS", edts: "EDITS", edit: "EDITS", edits: "EDITS", editz: "EDITS", ed: "EDITS",
  fut: "FUT", futbol: "FUTBOL", football: "FOOTBALL", fball: "FOOTBALL", ftbl: "FOOTBALL",
  goal: "GOAL", goals: "GOALS", gol: "GOL", golo: "GOLO", soccer: "SOCCER", calcio: "CALCIO",
  fc: "FC", cf: "CF", tv: "TV", hd: "HD", vids: "VIDS", vid: "VID", clips: "CLIPS",
};

/**
 * Deterministic, readable code ideas from an Instagram handle (no AI): splits on
 * separators/digits, expands common abbreviations, keeps letters only (so no
 * O/0 or I/1 mix-ups) and 5–10 characters. Callers filter out taken codes.
 */
export function codeIdeasFromHandle(handle: string, name = ""): string[] {
  const parts = `${handle} ${name}`
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter(Boolean)
    .map((p) => ABBREV[p] ?? p.toUpperCase());
  const uniq = [...new Set(parts)];
  const core = uniq.filter((p) => !["EDITS", "FC", "CF", "TV", "HD", "VIDS", "VID", "CLIPS"].includes(p));
  const head = core[0] ?? uniq[0] ?? "KOBRA";
  const raw = [
    head.length >= 5 && head.length <= 8 ? head : "",
    uniq.slice(0, 2).join(""),
    `${head}EDITS`,
    `${head}FC`,
    `${head}GOL`,
    `${head}TEN`,
    uniq.join(""),
  ];
  // Too-long ideas are dropped rather than cut (a chopped word is hard to remember).
  const ok = raw.map((c) => c.replace(/[^A-Z]/g, "")).filter((c) => c.length >= 5 && c.length <= 10);
  return [...new Set(ok)];
}
