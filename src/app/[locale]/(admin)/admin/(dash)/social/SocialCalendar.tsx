import Link from "next/link";
import type { ReactNode } from "react";
import { prisma } from "@/lib/prisma";
import { ensureSchema } from "@/lib/db-bootstrap";
import { getCarouselSettings, nextSlot } from "@/lib/tiktok-carousel";
import { getIgSettings, nextIgSlot } from "@/lib/instagram-post";
import { getSocialStats, type SocialStats } from "@/lib/social";
import { cn } from "@/lib/cn";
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
  APP: { label: "Publicar na app", cls: "bg-[color:var(--warning-bg)] text-[color:var(--warning-fg)]" },
  EXPORTED: { label: "Descarregado", cls: "bg-cloud-2 text-mute" },
  PUBLISHED: { label: "Publicado", cls: "bg-[color:var(--success-bg)] text-[color:var(--success-fg)]" },
  FAILED: { label: "Falhou", cls: "bg-[color:var(--danger-bg)] text-[color:var(--danger-fg)]" },
};

type Post = { id: string; at: Date; kind: Kind; status: string };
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

/**
 * Big sentence for the picked day against the daily plan: "Hoje faltam 1 reel e
 * 1 carrossel." (only what still has a free slot that day), "Hoje está completo ✓",
 * or progress for past days ("Ontem: 2 de 2 reels, 0 de 1 carrossel.").
 */
function DaySentence({ label, ahead, posts, plan, free }: { label: string; ahead: boolean; posts: Post[]; plan: Plan; free: Free[] }) {
  const kinds = Object.keys(plan) as Kind[];
  const done = (k: Kind) => posts.filter((p) => p.kind === k).length;
  const missing = kinds
    .map((k) => [k, Math.min(Math.max(0, plan[k]! - done(k)), free.filter((f) => f.kind === k).length)] as const)
    .filter(([, c]) => c > 0);
  const complete = kinds.every((k) => done(k) >= plan[k]!);
  const strong = (t: string) => <span className="text-ink">{t}</span>;

  let body: ReactNode;
  if (ahead && missing.length) {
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
  days: string[];
  sel: string;
  today: string;
  posts: Post[];
  free: Free[];
  plan: Plan;
  next: Free;
  after?: Free;
  note: string;
  chips: ReactNode;
}) {
  const { net, days, sel, today } = p;
  const byDay = (k: string) => p.posts.filter((x) => dayKey(x.at) === k);
  const dayPosts = byDay(sel);
  const rows = [
    ...dayPosts.map((x) => ({ t: x.at.getTime(), post: x as Post | null, free: null as Free | null })),
    ...p.free.filter((f) => dayKey(f.at) === sel).map((f) => ({ t: f.at.getTime(), post: null, free: f })),
  ].sort((a, b) => a.t - b.t);
  const href = `/admin/social?tab=${NET[net].tab}`;

  return (
    <section className="relative overflow-hidden rounded-2xl border border-line bg-card p-5 admin-shadow">
      <div aria-hidden className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full opacity-20 blur-3xl" style={{ background: NET[net].color }} />
      <div className="relative flex flex-col gap-5">
        <header className="flex flex-wrap items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: NET[net].color }} />
          <h2 className="mr-auto text-[17px] font-semibold text-ink">
            {NET[net].name}
            <span className="ml-2 text-[13px] font-normal text-mute">{planText(p.plan)} por dia</span>
          </h2>
          {p.chips}
        </header>

        {/* Próximo a agendar */}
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

        {/* Week strip */}
        <nav className="grid grid-cols-7 gap-1 rounded-xl bg-cloud/60 p-1" aria-label={`Semana — ${NET[net].name}`}>
          {days.map((k, i) => {
            const count = byDay(k).length;
            const on = k === sel;
            return (
              <Link
                key={k}
                href={k === today ? "/admin/social" : `/admin/social?day=${k}`}
                aria-current={on ? "date" : undefined}
                className={cn("flex flex-col items-center gap-0.5 rounded-lg py-2 text-center", on ? "bg-cloud-2" : "hover:bg-cloud")}
              >
                <span className={cn("text-[11px]", on ? "text-ink" : "text-faint")}>{WD_SHORT[i]}</span>
                <span className={cn("font-mono text-[14px]", on ? "font-semibold text-ink" : k === today ? "text-[var(--accent)]" : "text-mute")}>
                  {+k.slice(8)}
                </span>
                <span className="h-1.5 w-1.5 rounded-full" style={{ background: count ? NET[net].color : "transparent" }} />
              </Link>
            );
          })}
        </nav>

        <DaySentence
          label={dayName(sel, today)}
          ahead={daysBetween(today, sel) >= 0}
          posts={dayPosts}
          plan={p.plan}
          free={p.free.filter((f) => dayKey(f.at) === sel)}
        />

        <ul className="flex flex-col gap-1.5">
          {rows.length === 0 && <li className="text-[13px] text-faint">Nada neste dia.</li>}
          {rows.map((r) =>
            r.post ? (
              <li key={r.post.id}>
                <Link href={href} className="flex items-center gap-3 rounded-xl bg-cloud px-3 py-2.5 hover:bg-cloud-2">
                  <Tile net={net} kind={r.post.kind} />
                  <span className="flex-1 text-[14px] text-ink">{KIND_LABEL[r.post.kind][0]}</span>
                  <span className={cn("rounded px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.06em]", (STATUS[r.post.status] ?? STATUS.EXPORTED).cls)}>
                    {(STATUS[r.post.status] ?? { label: r.post.status }).label}
                  </span>
                  <span className="w-12 text-right font-mono text-[13px] text-mute">{timeFmt.format(r.post.at)}</span>
                </Link>
              </li>
            ) : (
              <li key={`free-${r.t}-${r.free!.kind}`}>
                <Link href={href} className="flex items-center gap-3 rounded-xl border border-dashed border-line-strong px-3 py-2.5 hover:bg-cloud">
                  <Tile net={net} kind={r.free!.kind} dim />
                  <span className="flex-1 text-[14px] text-faint">Livre — {KIND_LABEL[r.free!.kind][0].toLowerCase()}</span>
                  <span className="w-12 text-right font-mono text-[13px] text-faint">{timeFmt.format(r.free!.at)}</span>
                </Link>
              </li>
            ),
          )}
        </ul>
      </div>
    </section>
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

export async function SocialCalendar({ day, edit }: { day?: string; edit: boolean }) {
  await ensureSchema();
  const now = new Date();
  const today = dayKey(now);
  const sel = /^\d{4}-\d{2}-\d{2}$/.test(day ?? "") && !Number.isNaN(keyToUtc(day!).getTime()) ? day! : today;
  const start = mondayOf(sel);
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const from = new Date(keyToUtc(start).getTime() - 36 * 3_600_000);
  const to = new Date(keyToUtc(days[6]).getTime() + 36 * 3_600_000);
  const inWeek = { OR: [{ scheduledAt: { gte: from, lte: to } }, { postedAt: { gte: from, lte: to } }] };

  const [stats, ig, tt, igSet, ttSet, nextReel, nextCarousel, nextTt, draftsToday, ttMode] = await Promise.all([
    getSocialStats(),
    prisma.instagramPost.findMany({
      where: { status: { not: "CANCELLED" }, ...inWeek },
      select: { id: true, kind: true, status: true, scheduledAt: true, postedAt: true },
      take: 300,
    }),
    prisma.tikTokPost.findMany({
      where: { status: { not: "CANCELLED" }, ...inWeek },
      select: { id: true, kind: true, status: true, scheduledAt: true, postedAt: true },
      take: 300,
    }),
    getIgSettings(),
    getCarouselSettings(),
    nextIgSlot("reel", now.getTime()),
    nextIgSlot("carousel", now.getTime()),
    nextSlot(now.getTime()),
    prisma.tikTokPost.findMany({
      where: { status: { in: ["INBOX", "PUBLISHED"] }, postedAt: { gte: new Date(now.getTime() - 36 * 3_600_000) } },
      select: { postedAt: true },
    }),
    prisma.setting.findUnique({ where: { key: "tt.mode" } }),
  ]);
  const studio = ttMode?.value === "manual"; // TikTok Studio: the owner downloads and schedules there

  const igPosts: Post[] = ig.map((p) => ({
    id: p.id,
    at: p.status === "PUBLISHED" ? (p.postedAt ?? p.scheduledAt) : p.scheduledAt,
    kind: p.kind === "reel" ? "reel" : "carousel",
    status: p.status,
  }));
  const ttPosts: Post[] = tt.map((p) => ({
    id: p.id,
    at: p.status === "PUBLISHED" || p.status === "INBOX" ? (p.postedAt ?? p.scheduledAt) : p.scheduledAt,
    kind: p.kind === "photo" ? "carousel" : "video",
    status: studio && p.status === "SCHEDULED" ? "TO_DOWNLOAD" : p.status,
  }));

  // Instagram's fixed daily slots that are still free (future only).
  const soon = now.getTime() + 5 * 60_000;
  const igFree: Free[] = days.flatMap((k) =>
    [
      ...igSet.reelHours.map((h) => ({ at: lisbonInstant(k, h), kind: "reel" as Kind })),
      ...igSet.carouselHours.map((h) => ({ at: lisbonInstant(k, h), kind: "carousel" as Kind })),
    ].filter((f) => f.at.getTime() >= soon && !igPosts.some((x) => x.kind === f.kind && x.at.getTime() === f.at.getTime())),
  );
  const igNext = [
    { at: nextReel, kind: "reel" as Kind },
    { at: nextCarousel, kind: "carousel" as Kind },
  ].sort((a, b) => a.at.getTime() - b.at.getTime());
  // TikTok: 5 carousels a day at fixed hours; a day shows only as many free slots as it still has room for.
  const ttFree: Free[] = days.flatMap((k) => {
    const room = ttSet.hours.length - ttPosts.filter((x) => dayKey(x.at) === k).length;
    if (room <= 0) return [];
    return ttSet.hours
      .map((h) => ({ at: lisbonInstant(k, h), kind: "carousel" as Kind }))
      .filter((f) => f.at.getTime() >= soon && !ttPosts.some((x) => x.at.getTime() === f.at.getTime()))
      .slice(0, room);
  });
  const ttNext: Free = { at: nextTt, kind: "carousel" };
  const drafts = draftsToday.filter((r) => r.postedAt && dayKey(r.postedAt) === today).length;

  const updated = stats.updatedAt ? daysBetween(stats.updatedAt, today) : null;
  const updatedText =
    updated == null
      ? "Números ainda não atualizados"
      : `Números atualizados ${updated <= 0 ? "hoje" : updated === 1 ? "ontem" : `há ${updated} dias`} (${fmtKey(stats.updatedAt!, { day: "numeric", month: "short", year: "numeric" }).replace(".", "")})`;
  const followers = (f: number | null, goal: number | null) => (f == null ? null : goal ? `${num(f)} / ${num(goal)} seguidores` : `${num(f)} seguidores`);
  const month = fmtKey(sel, { month: "long", year: "numeric" });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h2 className="text-[22px] font-semibold capitalize text-ink">{month.replace(" de ", " ")}</h2>
        <div className="flex items-center gap-1">
          <Link href={`/admin/social?day=${addDays(sel, -7)}`} aria-label="Semana anterior" className="rounded-full border border-line px-3 py-1 text-[13px] text-mute hover:bg-cloud">
            ‹
          </Link>
          <Link href="/admin/social" className="rounded-full border border-line px-3 py-1 text-[13px] text-mute hover:bg-cloud">
            Hoje
          </Link>
          <Link href={`/admin/social?day=${addDays(sel, 7)}`} aria-label="Semana seguinte" className="rounded-full border border-line px-3 py-1 text-[13px] text-mute hover:bg-cloud">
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

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <NetCalendar
          net="ig"
          days={days}
          sel={sel}
          today={today}
          posts={igPosts}
          free={igFree}
          plan={{ reel: igSet.reelHours.length, carousel: igSet.carouselHours.length }}
          next={igNext[0]}
          after={igNext[1]}
          note="Publica na app do Instagram à hora indicada."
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
          days={days}
          sel={sel}
          today={today}
          posts={ttPosts}
          free={ttFree}
          plan={{ carousel: ttSet.hours.length }}
          next={ttNext}
          note={
            studio
              ? "Prepara aqui, descarrega e agenda no TikTok Studio."
              : `Rascunhos enviados hoje: ${drafts} de 5.`
          }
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
  );
}
