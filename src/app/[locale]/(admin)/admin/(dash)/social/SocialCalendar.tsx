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
 * Calendário of Admin → Redes sociais: one calendar per network (Instagram,
 * TikTok) with a week strip, what the picked day holds (posts + free slots)
 * and, on top, WHAT TO SCHEDULE NEXT (format + time). Account numbers are
 * typed by the owner and shown as small chips with their last update.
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
  ig: { name: "Instagram", color: "#e1306c", tile: "bg-[#e1306c]/15 text-[#f06292]", tab: "instagram" },
  tt: { name: "TikTok", color: "#25c7d4", tile: "bg-[#25c7d4]/15 text-[#25c7d4]", tab: "tiktok" },
} as const;
const KIND_LABEL: Record<Kind, [string, string]> = {
  reel: ["Reel", "reels"],
  carousel: ["Carrossel", "carrosséis"],
  video: ["Vídeo", "vídeos"],
};
const STATUS: Record<string, { label: string; cls: string }> = {
  SCHEDULED: { label: "Agendado", cls: "bg-[var(--accent-soft)] text-ink" },
  UPLOADING: { label: "A enviar", cls: "bg-[color:var(--warning-bg)] text-[color:var(--warning-fg)]" },
  PUBLISHING: { label: "A publicar", cls: "bg-[color:var(--warning-bg)] text-[color:var(--warning-fg)]" },
  PROCESSING: { label: "A processar", cls: "bg-[color:var(--warning-bg)] text-[color:var(--warning-fg)]" },
  INBOX: { label: "Nos rascunhos", cls: "bg-[color:var(--warning-bg)] text-[color:var(--warning-fg)]" },
  TO_DOWNLOAD: { label: "Por descarregar", cls: "bg-[color:var(--warning-bg)] text-[color:var(--warning-fg)]" },
  APP: { label: "Falta agendar", cls: "bg-[color:var(--warning-bg)] text-[color:var(--warning-fg)]" },
  EXPORTED: { label: "Falta agendar", cls: "bg-[color:var(--warning-bg)] text-[color:var(--warning-fg)]" },
  BOOKED: { label: "Agendado ✓", cls: "bg-[color:var(--success-bg)] text-[color:var(--success-fg)]" },
  PUBLISHED: { label: "Publicado", cls: "bg-[color:var(--success-bg)] text-[color:var(--success-fg)]" },
  FAILED: { label: "Falhou", cls: "bg-[color:var(--danger-bg)] text-[color:var(--danger-fg)]" },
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
const BUCKET_CLS: Record<Bucket, string> = {
  todo: "bg-[color:var(--warning-bg)] text-[color:var(--warning-fg)]",
  ready: "bg-[color:var(--warning-bg)] text-[color:var(--warning-fg)]",
  booked: "bg-[var(--accent-soft)] text-ink",
  posted: "bg-[color:var(--success-bg)] text-[color:var(--success-fg)]",
  failed: "bg-[color:var(--danger-bg)] text-[color:var(--danger-fg)]",
};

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

function Tile({ net, kind, dim }: { net: Net; kind: Kind; dim?: boolean }) {
  return (
    <span className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-lg", dim ? "bg-cloud-2 text-faint" : NET[net].tile)}>
      <KindIcon kind={kind} className="h-[18px] w-[18px]" />
    </span>
  );
}

function Chip({ children }: { children: ReactNode }) {
  return <span className="rounded-lg bg-cloud px-2.5 py-1 text-[12px] text-mute">{children}</span>;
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

/**
 * Big sentence for the picked day against the plan: "Hoje faltam 1 reel e
 * 1 carrossel." (free slots still ahead), "Hoje está completo ✓", or the
 * balance ("Ontem: 2 de 2 reels, 0 de 1 carrossel.").
 */
function DaySentence({ label, rows, plan }: { label: string; rows: Row[]; plan: Plan }) {
  const kinds = Object.keys(plan) as Kind[];
  const done = (k: Kind) => rows.filter((r) => r.slot?.kind === k && r.post).length;
  const missing = kinds.map((k) => [k, rows.filter((r) => r.slot?.kind === k && r.state === "free").length] as const).filter(([, c]) => c > 0);
  const complete = kinds.every((k) => done(k) >= plan[k]!);
  const strong = (t: string) => <span className="text-ink">{t}</span>;

  let body: ReactNode;
  if (missing.length) {
    const total = missing.reduce((n, [, c]) => n + c, 0);
    body = (
      <>
        {total === 1 ? " falta " : " faltam "}
        {missing.map(([k, c], i) => (
          <span key={k}>
            {i > 0 && (i === missing.length - 1 ? " e " : ", ")}
            {strong(kindCount(k, c))}
          </span>
        ))}
        .
      </>
    );
  } else if (complete) {
    body = <> está {strong("completo ✓")}</>;
  } else {
    body = (
      <>
        :{" "}
        {kinds.map((k, i) => (
          <span key={k}>
            {i > 0 && ", "}
            {strong(`${done(k)} de ${kindCount(k, plan[k]!)}`)}
          </span>
        ))}
        .
      </>
    );
  }
  return (
    <p className="text-[22px] font-semibold leading-snug tracking-[-0.01em] text-mute">
      {label}
      {body}
    </p>
  );
}

function NetCalendar(p: {
  net: Net;
  sel: string;
  today: string;
  posts: Post[];
  slots: Free[];
  soon: number;
  plan: Plan;
  next: Free;
  after?: Free;
  note: string;
  chips: ReactNode;
  filter: Bucket | null;
  details: Map<string, Detail>;
}) {
  const { net, sel, today, filter } = p;
  const dayPosts = p.posts.filter((x) => dayKey(x.at) === sel);
  const rows: Row[] = filter
    ? dayPosts
        .filter((x) => x.bucket === filter)
        .sort((a, b) => a.at.getTime() - b.at.getTime())
        .map((x) => ({ t: x.at.getTime(), slot: null, post: x, state: "post" }))
    : dayRows(
        p.slots.filter((f) => dayKey(f.at) === sel),
        dayPosts,
        p.soon,
      );
  const href = `/admin/social?tab=${NET[net].tab}`;
  const label = FILTERS.find(([k]) => k === filter)?.[1];

  return (
    <section className="relative overflow-hidden rounded-2xl border border-line bg-card p-5 admin-shadow">
      <div
        aria-hidden
        className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full opacity-20 blur-3xl"
        style={{ background: NET[net].color }}
      />
      <div className="relative flex flex-col gap-5">
        <header className="flex flex-wrap items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: NET[net].color }} />
          <h2 className="mr-auto text-[17px] font-semibold text-ink">
            {NET[net].name}
            <span className="ml-2 text-[13px] font-normal text-mute">{planText(p.plan)} por dia</span>
          </h2>
          {p.chips}
        </header>

        {/* Próximo a agendar — only when looking at today or ahead without a filter (else the day's posts come first) */}
        {!filter && sel >= today && (
          <div className="rounded-xl border border-line bg-paper/60 p-4">
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-faint">Próximo a agendar</p>
            <div className="mt-2 flex items-center gap-3">
              <Tile net={net} kind={p.next.kind} />
              <div className="min-w-0 flex-1">
                <p className="text-[18px] font-semibold leading-tight text-ink">{KIND_LABEL[p.next.kind][0]}</p>
                <p className="text-[13px] text-mute">{when(p.next.at, today)}</p>
              </div>
              <Link href={href} className="shrink-0 rounded-full bg-ink px-4 py-2 text-[13px] font-medium text-on-ink hover:bg-ink-2">
                Agendar
              </Link>
            </div>
            <p className="mt-3 text-[12px] text-faint">
              {p.after ? `Depois: ${KIND_LABEL[p.after.kind][0].toLowerCase()} · ${when(p.after.at, today)}. ` : ""}
              {p.note}
            </p>
          </div>
        )}

        {filter ? (
          <p className="text-[22px] font-semibold leading-snug tracking-[-0.01em] text-mute">
            {dayName(sel, today)} · {label}: <span className="text-ink">{rows.length}</span>
          </p>
        ) : (
          <DaySentence label={dayName(sel, today)} rows={rows} plan={p.plan} />
        )}

        <ul className="flex flex-col gap-1.5">
          {rows.map((r) => {
            if (r.post) {
              const d = p.details.get(r.post.id);
              const shown =
                r.post.status === "BOOKED" && r.post.bucket === "posted"
                  ? { label: "Postado ✓", cls: BUCKET_CLS.posted }
                  : (STATUS[r.post.status] ?? STATUS.PUBLISHED);
              const caption = d?.caption.split("\n").find((l) => l.trim()) ?? "";
              return (
                <li key={r.post.id} className="flex items-center gap-3 rounded-xl bg-cloud px-3 py-2.5">
                  {d?.photos.length ? (
                    <PostPhotos urls={d.photos} className="h-12 w-9 rounded-md bg-cloud-2 object-cover" />
                  ) : (
                    <Tile net={net} kind={r.post.kind} />
                  )}
                  <Link href={href} className="min-w-0 flex-1 hover:underline">
                    <span className="block text-[14px] text-ink">
                      {KIND_LABEL[r.post.kind][0]}
                      {!r.slot && !filter && <span className="ml-1.5 text-[12px] text-faint">(extra)</span>}
                    </span>
                    {caption && <span className="block truncate text-[12px] text-faint">{caption}</span>}
                  </Link>
                  <span className={cn("shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.06em]", shown.cls)}>
                    {shown.label}
                  </span>
                  <span className="w-12 shrink-0 text-right font-mono text-[13px] text-mute">{timeFmt.format(r.post.at)}</span>
                </li>
              );
            }
            return r.state === "free" ? (
              <li key={`free-${r.t}-${r.slot!.kind}`}>
                <Link href={href} className="flex items-center gap-3 rounded-xl border border-dashed border-line-strong px-3 py-2.5 hover:bg-cloud">
                  <Tile net={net} kind={r.slot!.kind} dim />
                  <span className="flex-1 text-[14px] text-faint">Livre — {KIND_LABEL[r.slot!.kind][0].toLowerCase()}</span>
                  <span className="w-12 text-right font-mono text-[13px] text-faint">{timeFmt.format(r.slot!.at)}</span>
                </Link>
              </li>
            ) : (
              <li key={`missed-${r.t}-${r.slot!.kind}`} className="flex items-center gap-3 rounded-xl px-3 py-2.5 opacity-60">
                <Tile net={net} kind={r.slot!.kind} dim />
                <span className="flex-1 text-[14px] text-faint line-through">{KIND_LABEL[r.slot!.kind][0]}</span>
                <span className="text-[12px] text-faint">passou</span>
                <span className="w-12 text-right font-mono text-[13px] text-faint">{timeFmt.format(r.slot!.at)}</span>
              </li>
            );
          })}
          {filter && !rows.length && <li className="rounded-xl px-3 py-2.5 text-[14px] text-faint">Nada neste dia.</li>}
        </ul>
      </div>
    </section>
  );
}

/**
 * The whole month (Mon–Sun weeks). Each day shows how many posts each network
 * has (only the filtered state when a filter is on); tap a day to see them.
 */
function MonthGrid(p: {
  weeks: string[][];
  month: string;
  sel: string;
  today: string;
  ig: Post[];
  tt: Post[];
  filter: Bucket | null;
  q: (day: string) => string;
}) {
  const count = (posts: Post[], k: string) => posts.filter((x) => dayKey(x.at) === k && (!p.filter || x.bucket === p.filter)).length;
  return (
    <section className="rounded-2xl border border-line bg-card p-3 admin-shadow sm:p-4" aria-label="Mês">
      <div className="grid grid-cols-7 gap-1 pb-1 text-center text-[11px] text-faint">
        {WD_SHORT.map((d, i) => (
          <span key={i}>{d}</span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {p.weeks.flat().map((k) => {
          const inMonth = k.slice(0, 7) === p.month;
          const on = k === p.sel;
          const ig = count(p.ig, k);
          const tt = count(p.tt, k);
          return (
            <Link
              key={k}
              href={p.q(k)}
              scroll={false}
              aria-current={on ? "date" : undefined}
              aria-label={`${fmtKey(k, { day: "numeric", month: "long" })}: ${ig} Instagram, ${tt} TikTok`}
              className={cn(
                "flex min-h-[52px] flex-col rounded-lg p-1.5 transition-colors sm:min-h-[64px]",
                on ? "bg-ink text-on-ink" : "hover:bg-cloud",
                !inMonth && !on && "opacity-40",
              )}
            >
              <span className={cn("font-mono text-[13px]", on ? "font-semibold" : k === p.today ? "font-semibold text-[var(--accent)]" : "text-ink")}>
                {+k.slice(8)}
              </span>
              <span className="mt-auto flex flex-wrap gap-1">
                {ig > 0 && <Count n={ig} color={NET.ig.color} />}
                {tt > 0 && <Count n={tt} color={NET.tt.color} />}
              </span>
            </Link>
          );
        })}
      </div>
      <p className="mt-2 flex gap-3 px-1 text-[11px] text-faint">
        <span className="inline-flex items-center gap-1">
          <span className="h-2 w-2 rounded-full" style={{ background: NET.ig.color }} /> Instagram
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2 w-2 rounded-full" style={{ background: NET.tt.color }} /> TikTok
        </span>
      </p>
    </section>
  );
}

function Count({ n, color }: { n: number; color: string }) {
  return (
    <span className="inline-flex items-center gap-0.5 font-mono text-[10px] leading-none">
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: color }} />
      <span className="hidden sm:inline">{n}</span>
    </span>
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
    updated == null
      ? "Números ainda não atualizados"
      : `Números atualizados ${updated <= 0 ? "hoje" : updated === 1 ? "ontem" : `há ${updated} dias`} (${fmtKey(stats.updatedAt!, { day: "numeric", month: "short", year: "numeric" }).replace(".", "")})`;
  const followers = (f: number | null, goal: number | null) =>
    f == null ? null : goal ? `${num(f)} / ${num(goal)} seguidores` : `${num(f)} seguidores`;
  const monthName = fmtKey(sel, { month: "long", year: "numeric" });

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
  const inMonth = (x: Post) => x.at >= from && x.at <= to && dayKey(x.at).slice(0, 7) === month;
  const monthCount = (b: Bucket | null) => [...igPosts, ...ttPosts].filter((x) => inMonth(x) && (!b || x.bucket === b)).length;
  const pill = (on: boolean) =>
    cn("rounded-full border px-3 py-1 text-[13px] transition-colors", on ? "border-ink bg-ink text-on-ink" : "border-line text-mute hover:bg-cloud");

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h2 className="text-[22px] font-semibold capitalize text-ink">{monthName.replace(" de ", " ")}</h2>
        <div className="flex items-center gap-1">
          <Link
            href={q(prevMonth)}
            scroll={false}
            aria-label="Mês anterior"
            className="rounded-full border border-line px-3 py-1 text-[13px] text-mute hover:bg-cloud"
          >
            ‹
          </Link>
          <Link href={q(today)} scroll={false} className="rounded-full border border-line px-3 py-1 text-[13px] text-mute hover:bg-cloud">
            Hoje
          </Link>
          <Link
            href={q(nextMonth)}
            scroll={false}
            aria-label="Mês seguinte"
            className="rounded-full border border-line px-3 py-1 text-[13px] text-mute hover:bg-cloud"
          >
            ›
          </Link>
        </div>
        <p className="text-[12px] text-faint sm:ml-auto">
          {updatedText} ·{" "}
          <Link href={`/admin/social?edit=1${sel === today ? "" : `&day=${sel}`}`} className="text-mute underline underline-offset-2 hover:text-ink">
            Atualizar
          </Link>
        </p>
      </div>

      {edit && <StatsForm s={stats} />}

      <nav className="flex flex-wrap gap-1.5" aria-label="Filtro">
        <Link href={q(sel, null)} scroll={false} className={pill(!filter)} aria-current={!filter ? "true" : undefined}>
          Todos <span className="font-mono text-[11px] opacity-70">{monthCount(null)}</span>
        </Link>
        {FILTERS.filter(([k]) => k !== "failed" || monthCount("failed") > 0).map(([k, label]) => (
          <Link key={k} href={q(sel, k)} scroll={false} className={pill(filter === k)} aria-current={filter === k ? "true" : undefined}>
            {label} <span className="font-mono text-[11px] opacity-70">{monthCount(k)}</span>
          </Link>
        ))}
      </nav>

      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="xl:sticky xl:top-20">
          <MonthGrid weeks={weeks} month={month} sel={sel} today={today} ig={igPosts} tt={ttPosts} filter={filter} q={(d) => q(d)} />
        </div>
        <div className="flex flex-col gap-4">
          <NetCalendar
            net="ig"
            sel={sel}
            today={today}
            posts={igPosts}
            slots={igSlots}
            soon={soon}
            plan={{ reel: IG_REELS_PER_DAY, carousel: IG_CAROUSELS_PER_DAY }}
            next={igNext[0]}
            after={igNext[1]}
            note="Publica na app do Instagram à hora indicada."
            filter={filter}
            details={details}
            chips={
              <>
                {followers(stats.igFollowers, stats.igGoal) && <Chip>{followers(stats.igFollowers, stats.igGoal)}</Chip>}
                {stats.igPosts != null && <Chip>{num(stats.igPosts)} posts</Chip>}
                {stats.igViews != null && <Chip>{num(stats.igViews)} visualizações</Chip>}
              </>
            }
          />
          <NetCalendar
            net="tt"
            sel={sel}
            today={today}
            posts={ttPosts}
            slots={ttSlots}
            soon={soon}
            plan={{ carousel: TT_PER_DAY_MAX }}
            next={ttNext}
            note={studio ? "Prepara aqui, descarrega e agenda no TikTok Studio." : `Rascunhos enviados hoje: ${drafts} de 5.`}
            filter={filter}
            details={details}
            chips={
              <>
                {followers(stats.ttFollowers, stats.ttGoal) && <Chip>{followers(stats.ttFollowers, stats.ttGoal)}</Chip>}
                {stats.ttLikes != null && <Chip>{num(stats.ttLikes)} curtidas</Chip>}
                {stats.ttPosts != null && <Chip>{num(stats.ttPosts)} posts</Chip>}
                {stats.ttViews != null && <Chip>{num(stats.ttViews)} visualizações (7 dias)</Chip>}
              </>
            }
          />
        </div>
      </div>
    </div>
  );
}
