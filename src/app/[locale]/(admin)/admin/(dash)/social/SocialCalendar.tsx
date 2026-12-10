import Link from "next/link";
import type { ReactNode } from "react";
import { prisma } from "@/lib/prisma";
import { ensureSchema } from "@/lib/db-bootstrap";
import { getCarouselSettings, mediaUrl, nextSlot, TT_PER_DAY_MAX } from "@/lib/tiktok-carousel";
import { getIgSettings, IG_CAROUSELS_PER_DAY, IG_REELS_PER_DAY, nextIgSlot } from "@/lib/instagram-post";
import { getSocialStats, type SocialStats } from "@/lib/social";
import { cn } from "@/lib/cn";
import { PostPhotos } from "../tiktok/PostPhotos";
import { saveSocialStatsAction } from "./actions";

/**
 * Calendário of Admin → Redes sociais, in the owner's dark reference style:
 * the next free slot (orange card) + month counts per state that double as
 * the filter, the whole month as a heat grid, the picked day on an hour axis
 * and as a checklist (both networks), and the owner-typed account numbers.
 */

const TZ = "Europe/Lisbon";
const dayKeyFmt = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" });
const timeFmt = new Intl.DateTimeFormat("pt-PT", { timeZone: TZ, hour: "2-digit", minute: "2-digit" });
const partsFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
const dayKey = (d: Date) => dayKeyFmt.format(d); // YYYY-MM-DD in Lisbon
const keyToUtc = (k: string) => new Date(`${k}T12:00:00Z`); // noon UTC: safe for date maths
const addDays = (k: string, n: number) => {
  const d = keyToUtc(k);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const weekdayIdx = (k: string) => (keyToUtc(k).getUTCDay() + 6) % 7; // 0 = Monday
const mondayOf = (k: string) => addDays(k, -weekdayIdx(k));
const daysBetween = (a: string, b: string) => Math.round((keyToUtc(b).getTime() - keyToUtc(a).getTime()) / 86400_000);
const fmtKey = (k: string, o: Intl.DateTimeFormatOptions) => keyToUtc(k).toLocaleDateString("pt-PT", { ...o, timeZone: "UTC" });

/** `hour`:00 Lisbon time on Lisbon day k, as a UTC instant. */
function lisbonInstant(k: string, hour: number): Date {
  const [y, m, d] = k.split("-").map(Number);
  const guess = Date.UTC(y, m - 1, d, hour);
  const p = Object.fromEntries(partsFmt.formatToParts(new Date(guess)).map((x) => [x.type, x.value]));
  const offset = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute) - guess;
  return new Date(guess - offset);
}

const WD_SHORT = ["S", "T", "Q", "Q", "S", "S", "D"];
const WD_LONG = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"];

function dayName(k: string, today: string): string {
  const diff = daysBetween(today, k);
  if (diff === 0) return "Hoje";
  if (diff === 1) return "Amanhã";
  if (diff === -1) return "Ontem";
  return `${WD_LONG[weekdayIdx(k)]}, ${fmtKey(k, { day: "numeric", month: "short" }).replace(".", "")}`;
}
const when = (d: Date, today: string) => `${dayName(dayKey(d), today)} · ${timeFmt.format(d)}`;
const num = (v: number) => String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ".");

type Net = "ig" | "tt";
type Kind = "reel" | "carousel" | "video";
const NET = {
  ig: { name: "Instagram", color: "#e1306c", tab: "instagram" },
  tt: { name: "TikTok", color: "#25c7d4", tab: "tiktok" },
} as const;
const KIND_LABEL: Record<Kind, [string, string]> = {
  reel: ["Reel", "reels"],
  carousel: ["Carrossel", "carrosséis"],
  video: ["Vídeo", "vídeos"],
};
/** What the owner still has to do with a post — the calendar's filter. */
type Bucket = "todo" | "ready" | "booked" | "posted" | "failed";
const FILTERS: [Bucket, string][] = [
  ["todo", "Por descarregar"],
  ["ready", "Falta agendar"],
  ["booked", "Agendado"],
  ["posted", "Postado"],
  ["failed", "Falhou"],
];
/**
 * "Postado" = published here, or scheduled by the owner (BOOKED) and its time
 * has come. "Agendado" = BOOKED still ahead, or the store publishes it itself.
 */
function bucketOf(status: string, at: Date, now: number, studio: boolean): Bucket {
  if (status === "PUBLISHED") return "posted";
  if (status === "FAILED") return "failed";
  if (status === "BOOKED") return at.getTime() <= now ? "posted" : "booked";
  if (status === "EXPORTED" || status === "APP" || status === "INBOX") return "ready";
  if (status === "SCHEDULED" && studio) return "todo";
  return "booked"; // SCHEDULED (auto) / UPLOADING / PUBLISHING / PROCESSING
}

type Post = {
  id: string;
  net: Net;
  at: Date;
  kind: Kind;
  status: string;
  bucket: Bucket;
};
/** Extra detail for the picked day's posts: photo(s) still stored + caption. */
type Detail = { photos: string[]; caption: string };
type Free = { at: Date; kind: Kind };

function KindIcon({ kind, className }: { kind: Kind; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      {kind === "carousel" ? (
        <>
          <rect x="8" y="3.5" width="12.5" height="14" rx="2.5" />
          <path d="M4.5 7.5v10a3 3 0 0 0 3 3h8" />
        </>
      ) : (
        <>
          <rect x="3" y="5" width="18" height="14" rx="3.5" />
          <path d="M10.5 9.5v5l4-2.5z" fill="currentColor" />
        </>
      )}
    </svg>
  );
}

type Plan = Partial<Record<Kind, number>>;
const kindCount = (k: Kind, c: number) => `${c} ${c === 1 ? KIND_LABEL[k][0].toLowerCase() : KIND_LABEL[k][1]}`;
const planText = (plan: Plan) =>
  (Object.entries(plan) as [Kind, number][]).map(([k, c]) => kindCount(k, c)).join(" + ");

/** One line of a day: a plan slot (filled by a post, free, or already passed) or an extra post outside the plan. */
type Row = { t: number; slot: Free | null; post: Post | null; state: "post" | "free" | "missed" };

/**
 * The day's rows: EVERY plan slot of that day (Instagram 2 reels + 1 carrossel,
 * TikTok 5 carrosséis) — a post at the slot's exact time fills it; other posts
 * of the same kind (e.g. drafts sent "now") fill past slots first, then the
 * latest free ones, so the earliest free slot stays the "Próximo a agendar".
 * Posts beyond the plan are listed as extra rows.
 */
function dayRows(slots: Free[], posts: Post[], soon: number): Row[] {
  const filled = new Map<number, Post>();
  const used = new Set<string>();
  slots.forEach((sl, i) => {
    const p = posts.find((x) => !used.has(x.id) && x.kind === sl.kind && x.at.getTime() === sl.at.getTime());
    if (p) {
      filled.set(i, p);
      used.add(p.id);
    }
  });
  const order = slots
    .map((_, i) => i)
    .filter((i) => !filled.has(i))
    .sort((a, b) => {
      const pa = slots[a].at.getTime() < soon;
      const pb = slots[b].at.getTime() < soon;
      if (pa !== pb) return pa ? -1 : 1;
      return pa ? slots[a].at.getTime() - slots[b].at.getTime() : slots[b].at.getTime() - slots[a].at.getTime();
    });
  for (const p of posts.filter((x) => !used.has(x.id)).sort((a, b) => a.at.getTime() - b.at.getTime())) {
    const i = order.find((j) => !filled.has(j) && slots[j].kind === p.kind);
    if (i !== undefined) {
      filled.set(i, p);
      used.add(p.id);
    }
  }
  const rows: Row[] = slots.map((sl, i) => {
    const p = filled.get(i) ?? null;
    return { t: (p ?? sl).at.getTime(), slot: sl, post: p, state: p ? "post" : sl.at.getTime() >= soon ? "free" : "missed" };
  });
  for (const p of posts) if (!used.has(p.id)) rows.push({ t: p.at.getTime(), slot: null, post: p, state: "post" });
  return rows.sort((a, b) => a.t - b.t);
}

/* ------------------------------------------------------------------ look */
// Owner's dark reference (Dec 2026): near-black cards, orange = done, peach /
// rose / cream for the states still open. Scoped by `.social-x` (globals.css).

const B_COLOR: Record<Bucket | "free", string> = {
  posted: "var(--sx-orange)",
  booked: "var(--sx-peach)",
  ready: "var(--sx-rose)",
  todo: "var(--sx-cream)",
  failed: "#ff7a7a",
  free: "var(--sx-cell)",
};
const B_LABEL = Object.fromEntries(FILTERS) as Record<Bucket, string>;
/** The state that needs the owner most colours a whole day in the month. */
const URGENCY: Bucket[] = ["failed", "todo", "ready", "booked", "posted"];
const darkText = (b: Bucket | "free") => b !== "posted" && b !== "free";

type IconName = "clock" | "download" | "pending" | "check" | "done" | "alert";
function Icon({ name, className = "h-4 w-4" }: { name: IconName; className?: string }) {
  const d: Record<IconName, ReactNode> = {
    clock: (
      <>
        <circle cx="12" cy="12" r="8.5" />
        <path d="M12 7.5V12l3 2" />
      </>
    ),
    download: <path d="M12 4v11m0 0-4-4m4 4 4-4M5 19h14" />,
    pending: (
      <>
        <rect x="4" y="5" width="16" height="15" rx="3" />
        <path d="M8 3v4M16 3v4M4 10h16" />
      </>
    ),
    check: (
      <>
        <rect x="4" y="5" width="16" height="15" rx="3" />
        <path d="m9 14 2 2 4-4M8 3v4M16 3v4" />
      </>
    ),
    done: (
      <>
        <circle cx="12" cy="12" r="8.5" />
        <path d="m8.5 12 2.5 2.5 4.5-5" />
      </>
    ),
    alert: <path d="M12 4 3 19h18L12 4Zm0 6v4m0 3v.01" />,
  };
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      {d[name]}
    </svg>
  );
}

/** Small "– – –" progress marks, like the reference's stat cards. */
function Dashes({ share, color }: { share: number; color: string }) {
  const lit = share > 0 ? Math.max(1, Math.round(Math.min(1, share) * 4)) : 0;
  return (
    <span className="flex gap-1" aria-hidden>
      {Array.from({ length: 4 }, (_, i) => (
        <span key={i} className="h-[3px] w-3.5 rounded-full" style={{ background: i < lit ? color : "rgba(255,255,255,0.14)" }} />
      ))}
    </span>
  );
}

function StatCard(p: {
  href: string;
  icon: IconName;
  label: string;
  value: ReactNode;
  badge?: ReactNode;
  hero?: boolean;
  on?: boolean;
  dashes?: ReactNode;
  sub?: ReactNode;
  className?: string;
}) {
  return (
    <Link
      href={p.href}
      scroll={false}
      aria-current={p.on ? "true" : undefined}
      className={cn(
        "group relative flex min-h-[132px] flex-col overflow-hidden p-4 transition-transform hover:-translate-y-0.5",
        p.hero ? "sx-hero" : "sx-card",
        p.on && "ring-2 ring-[var(--sx-orange)] ring-offset-2 ring-offset-[#0b0b0b]",
        p.className,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span className={cn("grid h-8 w-8 place-items-center rounded-lg", p.hero ? "sx-glass text-white" : "bg-white text-[#141414]")}>
          <Icon name={p.icon} />
        </span>
        {p.badge && (
          <span className={cn("rounded-full px-2.5 py-0.5 text-[11px]", p.hero ? "sx-glass text-white" : "bg-white/[0.07] text-mute")}>{p.badge}</span>
        )}
      </div>
      <p className={cn("mt-auto pt-4 text-[14px]", p.hero ? "text-white/90" : "text-ink")}>{p.label}</p>
      <div className="flex items-end justify-between gap-2">
        <p className={cn("text-[28px] font-semibold leading-tight tracking-[-0.02em]", p.hero ? "text-white" : "text-ink")}>{p.value}</p>
        <span className="pb-2.5">{p.dashes}</span>
      </div>
      {p.sub && <p className={cn("mt-1 truncate text-[12px]", p.hero ? "text-white/80" : "text-faint")}>{p.sub}</p>}
    </Link>
  );
}

/**
 * The whole month as a heat grid: a day with posts is filled with the colour
 * of the state that still needs the owner most (orange = all posted); with a
 * filter only those posts count. Tap a day to see it.
 */
function MonthHeat(p: { weeks: string[][]; month: string; sel: string; today: string; posts: Post[]; filter: Bucket | null; q: (day: string) => string }) {
  const byDay = new Map<string, Post[]>();
  for (const x of p.posts) {
    if (p.filter && x.bucket !== p.filter) continue;
    const k = dayKey(x.at);
    byDay.set(k, [...(byDay.get(k) ?? []), x]);
  }
  return (
    <div>
      <div className="grid grid-cols-7 gap-1.5 pb-1.5 text-center text-[11px] text-faint">
        {WD_SHORT.map((d, i) => (
          <span key={i}>{d}</span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1.5">
        {p.weeks.flat().map((k) => {
          const list = byDay.get(k) ?? [];
          const top = URGENCY.find((b) => list.some((x) => x.bucket === b));
          const tone: Bucket | "free" = top ?? "free";
          const on = k === p.sel;
          const inMonth = k.slice(0, 7) === p.month;
          const ig = list.filter((x) => x.net === "ig").length;
          const tt = list.length - ig;
          return (
            <Link
              key={k}
              href={p.q(k)}
              scroll={false}
              aria-current={on ? "date" : undefined}
              aria-label={`${fmtKey(k, { day: "numeric", month: "long" })}: ${ig} Instagram, ${tt} TikTok${top ? ` — ${B_LABEL[top]}` : ""}`}
              className={cn(
                "flex min-h-[46px] flex-col justify-between rounded-[10px] p-1.5 transition-[transform,opacity] hover:scale-[1.04] sm:min-h-[58px] sm:p-2",
                !inMonth && "opacity-35",
                on && "ring-2 ring-white ring-offset-2 ring-offset-[#161616]",
              )}
              style={{ background: B_COLOR[tone] }}
            >
              <span
                className={cn(
                  "font-mono text-[12px] leading-none",
                  darkText(tone) ? "text-[#141414]" : tone === "posted" ? "text-white" : k === p.today ? "font-semibold text-[var(--sx-orange)]" : "text-mute",
                  k === p.today && "font-semibold underline decoration-2 underline-offset-[3px]",
                )}
              >
                {+k.slice(8)}
              </span>
              {list.length > 0 && (
                <span className={cn("self-end font-mono text-[10px] leading-none", darkText(tone) ? "text-[#141414]/70" : "text-white/80")}>
                  {list.length}
                </span>
              )}
            </Link>
          );
        })}
      </div>
      <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-[11px] text-mute">
        {[...URGENCY.slice().reverse(), "free" as const].map((b) => (
          <span key={b} className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: B_COLOR[b] }} />
            {b === "free" ? "Sem posts" : B_LABEL[b]}
          </span>
        ))}
      </p>
    </div>
  );
}

/** One line of the picked day, from either network. */
type Item = { net: Net; row: Row };

/** The picked day on an hour axis: one lane per network, a pill per post / free slot. */
function DayLine({ items, sel, now }: { items: Item[]; sel: string; now: number }) {
  const hours = items.map((i) => {
    const p = Object.fromEntries(partsFmt.formatToParts(new Date(i.row.t)).map((x) => [x.type, x.value]));
    return +p.hour + +p.minute / 60;
  });
  const start = Math.max(0, Math.min(8, Math.floor(Math.min(...hours, 24))));
  const end = 24;
  const x = (h: number) => `${((h - start) / (end - start)) * 100}%`;
  const ticks = Array.from({ length: Math.floor((end - start) / 2) + 1 }, (_, i) => start + i * 2);
  const nowP = Object.fromEntries(partsFmt.formatToParts(new Date(now)).map((x) => [x.type, x.value]));
  const nowH = dayKey(new Date(now)) === sel ? +nowP.hour + +nowP.minute / 60 : null;
  return (
    <div className="relative pl-9">
      <div className="relative h-5">
        {ticks.map((h) => (
          <span key={h} className="absolute -translate-x-1/2 font-mono text-[10px] text-faint" style={{ left: x(h) }}>
            {String(h % 24).padStart(2, "0")}h
          </span>
        ))}
      </div>
      {(["ig", "tt"] as Net[]).map((net) => {
        // Pills closer than ~1.6 h would touch: put them on the next sub-row.
        const rowsEnd: number[] = [];
        const placed = items
          .map((it, i) => ({ it, h: hours[i] }))
          .filter(({ it }) => it.net === net)
          .map(({ it, h }) => {
            let lane = rowsEnd.findIndex((e) => h - e >= 1.6);
            if (lane < 0) lane = rowsEnd.push(h) - 1;
            else rowsEnd[lane] = h;
            return { it, h, lane };
          });
        const lanes = Math.max(1, rowsEnd.length);
        return (
          <div key={net} className="relative border-t border-white/[0.06]" style={{ height: 16 + lanes * 32 }}>
            <span className="absolute -left-9 top-1/2 -translate-y-1/2 font-mono text-[11px] text-mute">{net === "ig" ? "IG" : "TT"}</span>
            {ticks.map((h) => (
              <span key={h} className="absolute inset-y-0 w-px bg-white/[0.04]" style={{ left: x(h) }} />
            ))}
            {placed.map(({ it, h, lane }, i) => {
              const r = it.row;
              const tone: Bucket | "free" = r.post ? r.post.bucket : "free";
              const time = timeFmt.format(new Date(r.t));
              return (
                <span
                  key={i}
                  title={`${KIND_LABEL[(r.post ?? r.slot)!.kind][0]} · ${time} · ${r.post ? B_LABEL[r.post.bucket] : "Livre"}`}
                  className={cn(
                    "absolute -translate-x-1/2 whitespace-nowrap rounded-full px-2.5 py-1 font-mono text-[11px] font-medium",
                    !r.post && "border border-dashed border-white/20 text-faint",
                    r.post && (darkText(tone) ? "text-[#141414]" : "text-white"),
                  )}
                  style={{ top: 8 + lane * 32, left: `clamp(28px, ${x(h)}, calc(100% - 28px))`, background: r.post ? B_COLOR[tone] : "transparent" }}
                >
                  {time}
                </span>
              );
            })}
          </div>
        );
      })}
      {nowH != null && nowH >= start && (
        <span className="pointer-events-none absolute bottom-0 top-5 w-px bg-[var(--sx-orange)]" style={{ left: `calc(2.25rem + (100% - 2.25rem) * ${(nowH - start) / (end - start)})` }}>
          <span className="absolute -left-[3px] -top-1 h-[7px] w-[7px] rounded-full bg-[var(--sx-orange)]" />
        </span>
      )}
    </div>
  );
}

/** "% of the plan handled" + the day's states as one stacked bar, like the reference's onboarding card. */
function StackBar({ items }: { items: Item[] }) {
  const parts = ([...URGENCY.slice().reverse(), "free"] as (Bucket | "free")[])
    .map((b) => [b, items.filter((i) => (i.row.post ? i.row.post.bucket === b : b === "free")).length] as const)
    .filter(([, n]) => n > 0);
  const total = parts.reduce((s, [, n]) => s + n, 0) || 1;
  return (
    <div className="flex gap-1.5">
      {parts.map(([b, n]) => (
        <div key={b} className="min-w-[44px]" style={{ flex: n }}>
          <p className="pb-1.5 text-[12px] text-mute">{Math.round((n / total) * 100)}%</p>
          <div
            className={cn("h-11 rounded-xl", b === "free" && "border border-dashed border-white/15")}
            style={{ background: B_COLOR[b] }}
            title={`${b === "free" ? "Livre" : B_LABEL[b]}: ${n}`}
          />
        </div>
      ))}
    </div>
  );
}

function CheckDot({ row }: { row: Row }) {
  const b = row.post?.bucket;
  if (b === "posted" || b === "booked")
    return (
      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full text-[12px] font-bold text-[#141414]" style={{ background: B_COLOR[b] }} aria-label={B_LABEL[b]}>
        ✓
      </span>
    );
  if (b === "failed")
    return (
      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 border-[#ff7a7a] text-[12px] font-bold text-[#ff7a7a]" aria-label="Falhou">
        !
      </span>
    );
  return (
    <span
      className={cn("h-6 w-6 shrink-0 rounded-full border-2", row.post ? "border-white/25" : "border-dashed border-white/15")}
      aria-label={b ? B_LABEL[b] : row.state === "free" ? "Livre" : "Passou"}
    />
  );
}

function DayList({ items, details, filter }: { items: Item[]; details: Map<string, Detail>; filter: Bucket | null }) {
  if (!items.length) return <p className="py-6 text-center text-[13px] text-faint">{filter ? `Nada "${B_LABEL[filter].toLowerCase()}" neste dia.` : "Nada neste dia."}</p>;
  return (
    <ul className="flex flex-col">
      {items.map(({ net, row: r }, i) => {
        const d = r.post ? details.get(r.post.id) : undefined;
        const kind = (r.post ?? r.slot)!.kind;
        const caption = d?.caption.split("\n").find((l) => l.trim()) ?? "";
        const state = r.post
          ? r.post.status === "FAILED"
            ? "Falhou"
            : B_LABEL[r.post.bucket]
          : r.state === "free"
            ? "Livre"
            : "Passou";
        return (
          <li key={r.post?.id ?? `${net}-${r.t}-${i}`} className={cn("flex items-center gap-3 border-b border-white/[0.06] py-2.5 last:border-0", r.state === "missed" && "opacity-50")}>
            {d?.photos.length ? (
              <PostPhotos urls={d.photos} className="h-11 w-8 rounded-md bg-white/5 object-cover" />
            ) : (
              <span className={cn("grid h-11 w-8 shrink-0 place-items-center rounded-md", r.post ? "bg-white/[0.06] text-ink" : "border border-dashed border-white/10 text-faint")}>
                <KindIcon kind={kind} className="h-4 w-4" />
              </span>
            )}
            <Link href={`/admin/social?tab=${NET[net].tab}`} className="min-w-0 flex-1">
              <p className={cn("truncate text-[14px]", r.post ? "text-ink" : "text-faint", r.state === "missed" && "line-through")}>
                {KIND_LABEL[kind][0]} <span className="text-faint">· {NET[net].name}</span>
                {r.post && !r.slot && !filter && <span className="text-faint"> (extra)</span>}
              </p>
              <p className="truncate text-[12px] text-faint">
                <span className="font-mono">{timeFmt.format(new Date(r.t))}</span> · {state}
                {caption && ` · ${caption}`}
              </p>
            </Link>
            <CheckDot row={r} />
          </li>
        );
      })}
    </ul>
  );
}

function StatsForm({ s }: { s: SocialStats }) {
  const field = (name: keyof SocialStats, label: string, type = "number") => (
    <label className="flex flex-col gap-1 text-[12px] text-mute">
      {label}
      <input
        name={name}
        type={type}
        min={type === "number" ? 0 : undefined}
        defaultValue={s[name] ?? ""}
        className="h-10 rounded-md border border-line bg-paper px-3 text-[15px] text-ink focus:border-[var(--accent)] focus:outline-none"
      />
    </label>
  );
  return (
    <form action={saveSocialStatsAction} className="grid gap-4 rounded-2xl border border-line bg-card p-4 admin-shadow">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {field("igFollowers", "Instagram seguidores")}
        {field("igGoal", "Instagram objetivo")}
        {field("igPosts", "Instagram posts")}
        {field("igViews", "Instagram visualizações")}
        <span className="hidden sm:block" />
        {field("ttFollowers", "TikTok seguidores")}
        {field("ttGoal", "TikTok objetivo")}
        {field("ttPosts", "TikTok posts")}
        {field("ttViews", "TikTok visualizações (7 dias)")}
        {field("ttLikes", "TikTok curtidas")}
      </div>
      <div className="flex gap-3">
        <button type="submit" className="inline-flex h-10 items-center rounded-md bg-ink px-4 text-[13px] font-medium text-on-ink hover:bg-ink-2">
          Guardar
        </button>
        <Link href="/admin/social" className="inline-flex h-10 items-center rounded-md border border-line px-4 text-[13px] text-mute hover:bg-cloud">
          Cancelar
        </Link>
      </div>
    </form>
  );
}

export async function SocialCalendar({ day, edit, filter: f }: { day?: string; edit: boolean; filter?: string }) {
  await ensureSchema();
  const now = new Date();
  const today = dayKey(now);
  const sel = /^\d{4}-\d{2}-\d{2}$/.test(day ?? "") && !Number.isNaN(keyToUtc(day!).getTime()) ? day! : today;
  const filter = FILTERS.some(([k]) => k === f) ? (f as Bucket) : null;
  const month = sel.slice(0, 7);
  const first = `${month}-01`;
  const last = addDays(addDays(first, 32).slice(0, 8) + "01", -1);
  const gridStart = mondayOf(first);
  const gridDays = Array.from({ length: daysBetween(gridStart, addDays(mondayOf(last), 6)) + 1 }, (_, i) => addDays(gridStart, i));
  const weeks = Array.from({ length: gridDays.length / 7 }, (_, w) => gridDays.slice(w * 7, w * 7 + 7));
  const from = new Date(keyToUtc(gridDays[0]).getTime() - 36 * 3_600_000);
  const to = new Date(keyToUtc(gridDays[gridDays.length - 1]).getTime() + 36 * 3_600_000);
  const inRange = {
    OR: [{ scheduledAt: { gte: from, lte: to } }, { postedAt: { gte: from, lte: to } }],
  };
  const selFrom = new Date(keyToUtc(sel).getTime() - 36 * 3_600_000);
  const selTo = new Date(keyToUtc(sel).getTime() + 36 * 3_600_000);
  const inSel = {
    OR: [{ scheduledAt: { gte: selFrom, lte: selTo } }, { postedAt: { gte: selFrom, lte: selTo } }],
  };
  const lite = {
    id: true,
    kind: true,
    status: true,
    scheduledAt: true,
    postedAt: true,
  } as const;

  const [stats, ig, tt, igDay, ttDay, igSet, ttSet, nextReel, nextCarousel, nextTt, draftsToday, ttMode] = await Promise.all([
    getSocialStats(),
    prisma.instagramPost.findMany({
      where: { status: { not: "CANCELLED" }, ...inRange },
      select: lite,
      take: 2000,
    }),
    prisma.tikTokPost.findMany({
      where: { status: { not: "CANCELLED" }, ...inRange },
      select: lite,
      take: 2000,
    }),
    // The picked day only: photos + caption for its rows.
    prisma.instagramPost.findMany({
      where: { status: { not: "CANCELLED" }, ...inSel },
      select: {
        id: true,
        kind: true,
        photoIds: true,
        coverMediaId: true,
        caption: true,
      },
    }),
    prisma.tikTokPost.findMany({
      where: { status: { not: "CANCELLED" }, ...inSel },
      select: { id: true, photoIds: true, caption: true },
    }),
    getIgSettings(),
    getCarouselSettings(),
    nextIgSlot("reel", now.getTime()),
    nextIgSlot("carousel", now.getTime()),
    nextSlot(now.getTime()),
    prisma.tikTokPost.findMany({
      where: {
        status: { in: ["INBOX", "PUBLISHED"] },
        postedAt: { gte: new Date(now.getTime() - 36 * 3_600_000) },
      },
      select: { postedAt: true },
    }),
    prisma.setting.findUnique({ where: { key: "tt.mode" } }),
  ]);
  const studio = ttMode?.value === "manual"; // TikTok Studio: the owner downloads and schedules there
  const nowMs = now.getTime();

  const igPosts: Post[] = ig.map((p) => {
    const at = p.status === "PUBLISHED" ? (p.postedAt ?? p.scheduledAt) : p.scheduledAt;
    return {
      id: p.id,
      net: "ig",
      at,
      kind: p.kind === "reel" ? "reel" : "carousel",
      status: p.status,
      bucket: bucketOf(p.status, at, nowMs, false),
    }; // APP = owner schedules it; SCHEDULED = the store publishes
  });
  const ttPosts: Post[] = tt.map((p) => {
    const at = p.status === "PUBLISHED" || p.status === "INBOX" ? (p.postedAt ?? p.scheduledAt) : p.scheduledAt;
    return {
      id: p.id,
      net: "tt",
      at,
      kind: p.kind === "photo" ? "carousel" : "video",
      status: studio && p.status === "SCHEDULED" ? "TO_DOWNLOAD" : p.status,
      bucket: bucketOf(p.status, at, nowMs, studio),
    };
  });

  // Photos of the picked day that still exist (slides are freed a few days after posting; covers stay).
  const wanted = [
    ...igDay.map((p) => (p.kind === "reel" ? (p.coverMediaId ? [p.coverMediaId] : []) : p.photoIds)),
    ...ttDay.map((p) => p.photoIds),
  ].flat();
  const stored = new Set(
    wanted.length
      ? (
          await prisma.tikTokMedia.findMany({
            where: { id: { in: wanted } },
            select: { id: true },
          })
        ).map((m) => m.id)
      : [],
  );
  const details = new Map<string, Detail>();
  for (const p of igDay) {
    const ids = p.kind === "reel" ? (p.coverMediaId ? [p.coverMediaId] : []) : p.photoIds;
    details.set(p.id, {
      photos: ids.filter((id) => stored.has(id)).map((id) => mediaUrl(id)),
      caption: p.caption,
    });
  }
  for (const p of ttDay)
    details.set(p.id, {
      photos: p.photoIds.filter((id) => stored.has(id)).map((id) => mediaUrl(id)),
      caption: p.caption,
    });

  // Plan slots of the picked day (past and future); the day view decides filled / free / passed.
  const soon = nowMs + 5 * 60_000;
  const igSlots: Free[] = [
    ...igSet.reelHours.map((h) => ({
      at: lisbonInstant(sel, h),
      kind: "reel" as Kind,
    })),
    ...igSet.carouselHours.map((h) => ({
      at: lisbonInstant(sel, h),
      kind: "carousel" as Kind,
    })),
  ].sort((a, b) => a.at.getTime() - b.at.getTime());
  const igNext = [
    { at: nextReel, kind: "reel" as Kind },
    { at: nextCarousel, kind: "carousel" as Kind },
  ].sort((a, b) => a.at.getTime() - b.at.getTime());
  const ttSlots: Free[] = ttSet.hours.map((h) => ({
    at: lisbonInstant(sel, h),
    kind: "carousel" as Kind,
  }));
  const ttNext: Free = { at: nextTt, kind: "carousel" };
  const drafts = draftsToday.filter((r) => r.postedAt && dayKey(r.postedAt) === today).length;

  const updated = stats.updatedAt ? daysBetween(stats.updatedAt, today) : null;
  const updatedText =
    updated == null ? "Números por atualizar" : `Números de ${updated <= 0 ? "hoje" : updated === 1 ? "ontem" : `há ${updated} dias`}`;
  const monthName = fmtKey(sel, { month: "long", year: "numeric" }).replace(" de ", " ");
  const todayLong = fmtKey(today, { weekday: "long", day: "numeric", month: "long" });

  // Links keep the picked filter / day.
  const q = (d: string, fl: Bucket | null = filter) => {
    const ps = new URLSearchParams();
    if (d !== today) ps.set("day", d);
    if (fl) ps.set("f", fl);
    const s = ps.toString();
    return s ? `/admin/social?${s}` : "/admin/social";
  };
  const prevMonth = addDays(first, -1).slice(0, 8) + "01";
  const nextMonth = addDays(last, 1);
  const all = [...igPosts, ...ttPosts];
  const ofMonth = all.filter((x) => dayKey(x.at).slice(0, 7) === month);
  const monthCount = (b: Bucket) => ofMonth.filter((x) => x.bucket === b).length;
  const todayCount = (b: Bucket) => all.filter((x) => x.bucket === b && dayKey(x.at) === today).length;

  // The picked day, both networks: every plan slot (or, with a filter, only those posts).
  const dayOf = (net: Net, posts: Post[], slots: Free[], useFilter = true): Item[] => {
    const mine = posts.filter((x) => dayKey(x.at) === sel);
    const rows: Row[] = filter && useFilter
      ? mine.filter((x) => x.bucket === filter).map((x) => ({ t: x.at.getTime(), slot: null, post: x, state: "post" }))
      : dayRows(slots, mine, soon);
    return rows.map((row) => ({ net, row }));
  };
  const items = [...dayOf("ig", igPosts, igSlots), ...dayOf("tt", ttPosts, ttSlots)].sort((a, b) => a.row.t - b.row.t);
  const planItems = filter ? [...dayOf("ig", igPosts, igSlots, false), ...dayOf("tt", ttPosts, ttSlots, false)] : items;
  const slotTotal = igSlots.length + ttSlots.length;
  const handled = planItems.filter((i) => i.row.slot && i.row.post && (i.row.post.bucket === "posted" || i.row.post.bucket === "booked")).length;
  const pct = slotTotal ? Math.round((Math.min(handled, slotTotal) / slotTotal) * 100) : 0;

  // Hero: the next free slot on either network.
  const nexts = [
    { net: "ig" as Net, f: igNext[0] },
    { net: "tt" as Net, f: ttNext },
  ].sort((a, b) => a.f.at.getTime() - b.f.at.getTime());
  const [n1, n2] = nexts;
  const failedMonth = monthCount("failed");
  const pill = "grid h-8 min-w-8 place-items-center rounded-full bg-white/[0.06] px-3 text-[13px] text-mute transition-colors hover:bg-white/[0.12] hover:text-ink";

  const cards: { b: Bucket; icon: IconName }[] = [
    { b: "todo", icon: "download" },
    { b: "ready", icon: "pending" },
    { b: "booked", icon: "check" },
    { b: "posted", icon: "done" },
  ];

  return (
    <div className="social-x flex flex-col gap-3 text-ink">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h2 className="text-[24px] font-semibold capitalize tracking-[-0.01em]">{monthName}</h2>
        <span className="rounded-full bg-white/[0.06] px-3 py-1 text-[12px] text-mute">{todayLong}</span>
        <div className="flex items-center gap-1">
          <Link href={q(prevMonth)} scroll={false} aria-label="Mês anterior" className={pill}>
            ‹
          </Link>
          <Link href={q(today)} scroll={false} className={pill}>
            Hoje
          </Link>
          <Link href={q(nextMonth)} scroll={false} aria-label="Mês seguinte" className={pill}>
            ›
          </Link>
        </div>
        {failedMonth > 0 && (
          <Link href={q(sel, filter === "failed" ? null : "failed")} scroll={false} className="rounded-full bg-[#ff7a7a]/15 px-3 py-1 text-[12px] text-[#ff7a7a]">
            Falhou {failedMonth}
          </Link>
        )}
      </div>

      {edit && <StatsForm s={stats} />}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatCard
          hero
          className="col-span-2 lg:col-span-1"
          href={`/admin/social?tab=${NET[n1.net].tab}`}
          icon="clock"
          badge={dayName(dayKey(n1.f.at), today)}
          label={`Próximo · ${KIND_LABEL[n1.f.kind][0]} ${NET[n1.net].name}`}
          value={timeFmt.format(n1.f.at)}
          sub={`Depois: ${NET[n2.net].name} · ${when(n2.f.at, today)}${!studio ? ` · rascunhos hoje ${drafts}/5` : ""}`}
        />
        {cards.map(({ b, icon }) => {
          const n = monthCount(b);
          const t = todayCount(b);
          return (
            <StatCard
              key={b}
              href={q(sel, filter === b ? null : b)}
              on={filter === b}
              icon={icon}
              label={B_LABEL[b]}
              value={n}
              badge={t ? `hoje ${t}` : "este mês"}
              dashes={<Dashes share={ofMonth.length ? n / ofMonth.length : 0} color={B_COLOR[b]} />}
            />
          );
        })}
      </div>

      <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(320px,400px)]">
        <div className="flex min-w-0 flex-col gap-3">
          <section className="sx-card p-4 sm:p-5" aria-label="Mês">
            <header className="mb-3 flex items-center justify-between gap-2">
              <h3 className="text-[17px] font-medium">Calendário</h3>
              {filter ? (
                <Link href={q(sel, null)} scroll={false} className="rounded-full bg-white/[0.07] px-3 py-1 text-[12px] text-ink hover:bg-white/[0.12]">
                  {B_LABEL[filter]} ✕
                </Link>
              ) : (
                <span className="rounded-full bg-white/[0.07] px-3 py-1 text-[12px] text-mute">Todos · {ofMonth.length}</span>
              )}
            </header>
            <MonthHeat weeks={weeks} month={month} sel={sel} today={today} posts={all} filter={filter} q={(d) => q(d)} />
          </section>

          <section className="sx-card hidden p-4 sm:block sm:p-5" aria-label="Linha do dia">
            <header className="mb-2 flex items-center justify-between gap-2">
              <h3 className="text-[17px] font-medium">{dayName(sel, today)}</h3>
              <span className="text-[12px] text-faint">
                IG {planText({ reel: IG_REELS_PER_DAY, carousel: IG_CAROUSELS_PER_DAY })} · TT {planText({ carousel: TT_PER_DAY_MAX })}
              </span>
            </header>
            {items.length ? <DayLine items={items.filter((i) => i.row.state !== "missed")} sel={sel} now={nowMs} /> : <p className="py-4 text-[13px] text-faint">Nada neste dia.</p>}
          </section>
        </div>

        <div className="flex min-w-0 flex-col gap-3">
          <section className="sx-card p-4 sm:p-5" aria-label="Dia escolhido">
            <header className="flex items-baseline justify-between gap-2">
              <h3 className="text-[17px] font-medium">{dayName(sel, today)}</h3>
              <span className="text-[26px] font-semibold tracking-[-0.02em]" title="Vagas do plano já agendadas ou postadas">
                {pct}%
              </span>
            </header>
            <div className="mt-3">
              <StackBar items={planItems} />
            </div>
            <div className="mt-4 rounded-2xl bg-black/25 px-3 pt-2 pb-1">
              <div className="flex items-center justify-between py-1.5">
                <p className="text-[14px] font-medium">{filter ? B_LABEL[filter] : "Posts do dia"}</p>
                <span className="rounded-full bg-[var(--sx-orange)]/15 px-2 py-0.5 text-[11px] text-[var(--sx-orange)]">
                  {items.filter((i) => i.row.post).length}
                </span>
              </div>
              <DayList items={items} details={details} filter={filter} />
            </div>
          </section>

          <section className="sx-card p-4 sm:p-5" aria-label="Contas">
            <header className="flex items-center justify-between gap-2">
              <h3 className="text-[17px] font-medium">Seguidores</h3>
              <Link
                href={`/admin/social?edit=1${sel === today ? "" : `&day=${sel}`}`}
                className="rounded-full bg-white/[0.07] px-3 py-1 text-[11px] text-mute hover:text-ink"
                title="Escreve os números das contas"
              >
                {updatedText} · Atualizar
              </Link>
            </header>
            <div className="mt-3 grid grid-cols-2 gap-3">
              {(
                [
                  ["Instagram", stats.igFollowers, stats.igGoal, [stats.igPosts != null && `${num(stats.igPosts)} posts`, stats.igViews != null && `${num(stats.igViews)} visual.`]],
                  ["TikTok", stats.ttFollowers, stats.ttGoal, [stats.ttLikes != null && `${num(stats.ttLikes)} curtidas`, stats.ttViews != null && `${num(stats.ttViews)} visual. 7d`]],
                ] as const
              ).map(([name, f, goal, extra]) => (
                <div key={name} className="min-w-0">
                  <p className="text-[12px] text-faint">{name}</p>
                  <p className="text-[26px] font-semibold leading-tight tracking-[-0.02em]">{f == null ? "—" : num(f)}</p>
                  {goal ? (
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/[0.08]" title={`Objetivo ${num(goal)}`}>
                      <div className="h-full rounded-full bg-[var(--sx-orange)]" style={{ width: `${Math.min(100, ((f ?? 0) / goal) * 100)}%` }} />
                    </div>
                  ) : null}
                  <p className="mt-1 truncate text-[11px] text-faint">{extra.filter(Boolean).join(" · ")}</p>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
