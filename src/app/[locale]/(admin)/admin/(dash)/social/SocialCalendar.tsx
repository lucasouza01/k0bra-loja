/* eslint-disable @next/next/no-img-element -- small queue thumbnails from our own media routes */
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { ensureSchema } from "@/lib/db-bootstrap";
import { mediaUrl } from "@/lib/tiktok-carousel";
import { getSocialStats, type SocialStats } from "@/lib/social";
import { cn } from "@/lib/cn";
import { Panel } from "../_components/ui";
import { saveSocialStatsAction } from "./actions";

/**
 * The calendar of Admin → Redes sociais: the REAL queues of both networks
 * (TikTok posts + Instagram posts) laid out by Lisbon day, a week at a time,
 * plus "Onde estamos" (numbers typed by the owner) and the two daily/monthly
 * limits that matter: Metricool's free 20 posts a month and TikTok's 5 drafts a day.
 */

const TZ = "Europe/Lisbon";
const dayKeyFmt = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" });
const timeFmt = new Intl.DateTimeFormat("pt-PT", { timeZone: TZ, hour: "2-digit", minute: "2-digit" });
const dayKey = (d: Date) => dayKeyFmt.format(d); // YYYY-MM-DD in Lisbon
const keyToUtc = (k: string) => new Date(`${k}T12:00:00Z`); // noon UTC: safe for date maths
const addDays = (k: string, n: number) => {
  const d = keyToUtc(k);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const mondayOf = (k: string) => addDays(k, -((keyToUtc(k).getUTCDay() + 6) % 7));
const WD = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
const shortDate = (k: string, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" }) =>
  keyToUtc(k).toLocaleDateString("pt-PT", { ...opts, timeZone: "UTC" });

const STATUS: Record<string, { label: string; tone: "ok" | "warn" | "bad" | "info" | "mute" }> = {
  SCHEDULED: { label: "Agendado", tone: "info" },
  UPLOADING: { label: "A enviar", tone: "warn" },
  PUBLISHING: { label: "A publicar", tone: "warn" },
  PROCESSING: { label: "A processar", tone: "warn" },
  INBOX: { label: "Nos rascunhos", tone: "warn" },
  EXPORTED: { label: "Descarregado", tone: "mute" },
  APP: { label: "Para agendar", tone: "warn" },
  PUBLISHED: { label: "Publicado", tone: "ok" },
  FAILED: { label: "Falhou", tone: "bad" },
};
const TONE = {
  ok: "bg-[color:var(--success-bg)] text-[color:var(--success-fg)]",
  warn: "bg-[color:var(--warning-bg)] text-[color:var(--warning-fg)]",
  bad: "bg-[color:var(--danger-bg)] text-[color:var(--danger-fg)]",
  info: "bg-[color:var(--accent-soft)] text-ink",
  mute: "bg-cloud text-mute",
};
const NET = { tt: { label: "TikTok", dot: "bg-[#25c7d4]" }, ig: { label: "Instagram", dot: "bg-[#e1306c]" } };

type Item = { id: string; net: "tt" | "ig"; at: Date; kind: string; status: string; thumb: string | null };

const n = (v: number | null) => (v == null ? "—" : v.toLocaleString("pt-PT"));

function NetStat({ net, f, goal, posts, views, viewsLabel, likes }: { net: "tt" | "ig"; f: number | null; goal: number | null; posts: number | null; views: number | null; viewsLabel: string; likes?: number | null }) {
  const pct = f != null && goal ? Math.min(100, (f / goal) * 100) : 0;
  return (
    <div className="rounded-xl border border-line bg-card p-4">
      <p className="flex items-center gap-2 text-[13px] text-mute">
        <span className={cn("h-2.5 w-2.5 rounded-full", NET[net].dot)} />
        {NET[net].label} · seguidores
      </p>
      <p className="mt-1 font-mono text-[28px] font-semibold leading-tight text-ink">
        {n(f)}
        {goal ? <span className="text-[14px] font-normal text-mute"> / {n(goal)}</span> : null}
      </p>
      {goal ? (
        <div className="mt-2 h-1.5 rounded-full bg-cloud">
          <div className="h-full rounded-full bg-[var(--accent)]" style={{ width: `${pct.toFixed(1)}%` }} />
        </div>
      ) : null}
      <p className="mt-2 text-[12px] text-faint">
        {n(posts)} posts · {n(views)} {viewsLabel}
        {likes != null ? ` · ${n(likes)} curtidas` : ""}
        {goal ? "" : " · sem objetivo"}
      </p>
    </div>
  );
}

function Limit({ title, used, max, note }: { title: string; used: number; max: number; note: string }) {
  const over = used > max;
  return (
    <div className="rounded-xl border border-line bg-card p-4">
      <p className="text-[13px] text-mute">{title}</p>
      <p className={cn("mt-1 font-mono text-[28px] font-semibold leading-tight", over ? "text-[color:var(--danger-fg)]" : "text-ink")}>
        {used}
        <span className="text-[14px] font-normal text-mute"> / {max}</span>
      </p>
      <div className="mt-2 h-1.5 rounded-full bg-cloud">
        <div
          className={cn("h-full rounded-full", over ? "bg-[color:var(--danger-fg)]" : "bg-ink")}
          style={{ width: `${Math.min(100, (used / max) * 100)}%` }}
        />
      </div>
      <p className="mt-2 text-[12px] text-faint">{note}</p>
    </div>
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
    <form action={saveSocialStatsAction} className="mt-4 grid gap-4 rounded-xl border border-line bg-paper/40 p-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {field("igFollowers", "Instagram seguidores")}
        {field("igGoal", "Instagram objetivo")}
        {field("igPosts", "Instagram posts")}
        {field("igViews", "Instagram visualizações")}
        {field("ttFollowers", "TikTok seguidores")}
        {field("ttGoal", "TikTok objetivo")}
        {field("ttPosts", "TikTok posts")}
        {field("ttViews", "TikTok visualizações (7 dias)")}
        {field("ttLikes", "TikTok curtidas")}
        {field("goalDate", "Objetivo até", "date")}
      </div>
      <div className="flex gap-3">
        <button type="submit" className="inline-flex h-10 items-center rounded-md bg-ink px-4 font-mono text-[11px] uppercase tracking-[0.1em] text-on-ink hover:bg-ink-2">
          Guardar
        </button>
        <Link href="/admin/social" className="inline-flex h-10 items-center rounded-md border border-line px-4 text-[13px] text-mute hover:bg-cloud">
          Cancelar
        </Link>
      </div>
    </form>
  );
}

export async function SocialCalendar({ week, edit }: { week?: string; edit: boolean }) {
  await ensureSchema();
  const now = new Date();
  const today = dayKey(now);
  const start = mondayOf(/^\d{4}-\d{2}-\d{2}$/.test(week ?? "") ? week! : today);
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const from = new Date(keyToUtc(start).getTime() - 36 * 3_600_000);
  const to = new Date(keyToUtc(days[6]).getTime() + 36 * 3_600_000);
  const monthKey = today.slice(0, 7);

  const [stats, tt, ig, monthReels, draftsToday] = await Promise.all([
    getSocialStats(),
    prisma.tikTokPost.findMany({
      where: { status: { not: "CANCELLED" }, OR: [{ scheduledAt: { gte: from, lte: to } }, { postedAt: { gte: from, lte: to } }] },
      select: { id: true, kind: true, status: true, scheduledAt: true, postedAt: true, photoIds: true },
      take: 400,
    }),
    prisma.instagramPost.findMany({
      where: { status: { not: "CANCELLED" }, OR: [{ scheduledAt: { gte: from, lte: to } }, { postedAt: { gte: from, lte: to } }] },
      select: { id: true, kind: true, status: true, scheduledAt: true, postedAt: true, photoIds: true, coverMediaId: true },
      take: 400,
    }),
    prisma.instagramPost.findMany({
      where: { kind: "reel", status: "APP", scheduledAt: { gte: new Date(now.getTime() - 40 * 86400_000), lte: new Date(now.getTime() + 40 * 86400_000) } },
      select: { scheduledAt: true },
    }),
    prisma.tikTokPost.findMany({
      where: { status: { in: ["INBOX", "PUBLISHED"] }, postedAt: { gte: new Date(now.getTime() - 36 * 3_600_000) } },
      select: { postedAt: true },
    }),
  ]);

  const items: Item[] = [
    ...tt.map((p) => ({
      id: p.id,
      net: "tt" as const,
      at: p.status === "PUBLISHED" || p.status === "INBOX" ? (p.postedAt ?? p.scheduledAt) : p.scheduledAt,
      kind: p.kind === "photo" ? "Carrossel" : "Vídeo",
      status: p.status,
      thumb: p.photoIds[0] ? mediaUrl(p.photoIds[0]) : null,
    })),
    ...ig.map((p) => ({
      id: p.id,
      net: "ig" as const,
      at: p.status === "PUBLISHED" ? (p.postedAt ?? p.scheduledAt) : p.scheduledAt,
      kind: p.kind === "reel" ? "Reel" : "Carrossel",
      status: p.status,
      thumb: p.coverMediaId ? mediaUrl(p.coverMediaId) : p.photoIds[0] ? mediaUrl(p.photoIds[0]) : null,
    })),
  ].sort((a, b) => a.at.getTime() - b.at.getTime());
  const byDay = new Map<string, Item[]>(days.map((d) => [d, []]));
  for (const it of items) byDay.get(dayKey(it.at))?.push(it);

  const weekItems = days.flatMap((d) => byDay.get(d) ?? []);
  const published = weekItems.filter((i) => i.status === "PUBLISHED").length;
  const metricool = monthReels.filter((r) => dayKey(r.scheduledAt).slice(0, 7) === monthKey).length;
  const drafts = draftsToday.filter((r) => r.postedAt && dayKey(r.postedAt) === today).length;
  const goalNote = stats.goalDate ? ` · objetivo até ${shortDate(stats.goalDate)}` : "";

  return (
    <div className="flex flex-col gap-6">
      <Panel
        title="Onde estamos"
        right={
          edit ? null : (
            <Link href="/admin/social?edit=1" className="text-[13px] text-mute underline underline-offset-2 hover:text-ink">
              Atualizar números
            </Link>
          )
        }
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <NetStat net="ig" f={stats.igFollowers} goal={stats.igGoal} posts={stats.igPosts} views={stats.igViews} viewsLabel="visualizações" />
          <NetStat net="tt" f={stats.ttFollowers} goal={stats.ttGoal} posts={stats.ttPosts} views={stats.ttViews} viewsLabel="visualizações (7 dias)" likes={stats.ttLikes} />
          <Limit
            title="Reels para o Metricool este mês"
            used={metricool}
            max={20}
            note={metricool > 20 ? `${metricool - 20} a mais: agenda esses na app do Instagram` : `${20 - metricool} vagas no plano grátis`}
          />
          <Limit title="Rascunhos TikTok enviados hoje" used={drafts} max={5} note={`Esta semana: ${published} publicados de ${weekItems.length}${goalNote}`} />
        </div>
        {edit ? <StatsForm s={stats} /> : null}
        {stats.updatedAt ? <p className="mt-3 text-[12px] text-faint">Números atualizados a {shortDate(stats.updatedAt, { day: "numeric", month: "long" })}.</p> : null}
      </Panel>

      <Panel
        title={`Semana de ${shortDate(days[0])} a ${shortDate(days[6], { day: "numeric", month: "short", year: "numeric" })}`}
        right={
          <div className="flex items-center gap-1">
            <Link href={`/admin/social?week=${addDays(start, -7)}`} className="rounded-md border border-line px-3 py-1.5 text-[13px] text-mute hover:bg-cloud" aria-label="Semana anterior">
              ◀
            </Link>
            <Link href="/admin/social" className="rounded-md border border-line px-3 py-1.5 text-[13px] text-mute hover:bg-cloud">
              Hoje
            </Link>
            <Link href={`/admin/social?week=${addDays(start, 7)}`} className="rounded-md border border-line px-3 py-1.5 text-[13px] text-mute hover:bg-cloud" aria-label="Semana seguinte">
              ▶
            </Link>
          </div>
        }
      >
        <div className="grid grid-cols-1 gap-2 md:grid-cols-7">
          {days.map((d, i) => {
            const list = byDay.get(d) ?? [];
            return (
              <section key={d} className={cn("flex min-h-[140px] flex-col rounded-xl border", d === today ? "border-[var(--accent)]" : "border-line")}>
                <header className={cn("flex items-baseline justify-between gap-2 border-b border-line px-3 py-2", d === today && "bg-[var(--accent-soft)]")}>
                  <span className="text-[13px] font-semibold text-ink">{WD[i]}</span>
                  <span className="font-mono text-[11px] text-mute">{shortDate(d, { day: "numeric", month: "numeric" })}</span>
                </header>
                <ul className="flex flex-1 flex-col gap-1.5 p-2">
                  {list.length === 0 && <li className="py-2 text-center text-[12px] text-faint">—</li>}
                  {list.map((it) => {
                    const s = STATUS[it.status] ?? { label: it.status, tone: "mute" as const };
                    return (
                      <li key={`${it.net}-${it.id}`}>
                        <Link
                          href={`/admin/social?tab=${it.net === "tt" ? "tiktok" : "instagram"}`}
                          className="flex items-start gap-2 rounded-lg border border-line bg-card p-1.5 hover:border-[var(--accent)]"
                        >
                          {it.thumb ? (
                            <img src={it.thumb} alt="" className="h-10 w-8 shrink-0 rounded bg-cloud object-cover" loading="lazy" />
                          ) : (
                            <span className="h-10 w-8 shrink-0 rounded bg-cloud" />
                          )}
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center gap-1.5 text-[12px] text-ink">
                              <span className={cn("h-2 w-2 shrink-0 rounded-full", NET[it.net].dot)} />
                              <span className="font-mono">{timeFmt.format(it.at)}</span>
                              <span className="truncate text-mute">{it.kind}</span>
                            </span>
                            <span className={cn("mt-1 inline-block rounded px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.06em]", TONE[s.tone])}>
                              {s.label}
                            </span>
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
        <p className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-faint">
          <span className="flex items-center gap-1.5">
            <span className={cn("h-2 w-2 rounded-full", NET.tt.dot)} /> TikTok
          </span>
          <span className="flex items-center gap-1.5">
            <span className={cn("h-2 w-2 rounded-full", NET.ig.dot)} /> Instagram
          </span>
          <span>Mostra os posts reais das duas filas (hora de Lisboa). Para juntar posts, usa as secções TikTok e Instagram.</span>
        </p>
      </Panel>
    </div>
  );
}
