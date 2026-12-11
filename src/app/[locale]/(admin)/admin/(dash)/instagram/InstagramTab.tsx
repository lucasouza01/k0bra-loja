/* eslint-disable @next/next/no-html-link-for-pages -- /api/instagram/connect is an OAuth redirect route, not a page */
import type { ReactNode } from "react";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { ensureSchema } from "@/lib/db-bootstrap";
import { CRON_SEEN_KEY } from "@/lib/tiktok-post";
import { getCaptionChips, getImportPrefs, importBundledCovers, listCovers, mediaUrl } from "@/lib/tiktok-carousel";
import {
  getIgSettings,
  getInstagramAccount,
  instagramConfigured,
  instagramStatus,
  nextIgSlot,
  squareQueuedIgPhotosOnce,
} from "@/lib/instagram-post";
import { cn } from "@/lib/cn";
import { Panel } from "../_components/ui";
import { IgPasteBox } from "./IgPasteBox";
import { CarouselCoverEditor } from "./CarouselCover";
import { SetupWizard } from "./SetupWizard";
import { getSettings } from "@/lib/settings";
import { AllReels, AppKit, CoverEditor, NewPost } from "./ReelTools";
import { ChangeTime, CoverPool, DownloadAll, ReadyDownload, type ReadyPost } from "../tiktok/CarouselTools";
import { CaptionChips, CaptionChipsEdit } from "../tiktok/CaptionChips";
import { TikTokSaver } from "../tiktok/TikTokSaver";
import { DeletePost } from "../tiktok/DeletePost";
import { PostCaption } from "../tiktok/PostCaption";
import { PostPhotos } from "../tiktok/PostPhotos";
import { sized } from "../tiktok/sized";
import { BUCKETS, igBucketWhere, isBucket, justAdded, newestOnTop, type SocialBucket } from "@/lib/social";
import { blobAccess, blobViewUrl } from "@/lib/blob-access";
import {
  setCaptionAction,
  setModeAction,
  igBookedAction,
  igDisconnectAction,
  igPublishNowAction,
  igRefreshAction,
  igRemoveAction,
  igSaveSettingsAction,
} from "./actions";


const STATUS: Record<string, { label: string; cls: string }> = {
  SCHEDULED: { label: "Agendado", cls: "bg-[color:var(--accent-soft)] text-ink" },
  PUBLISHING: { label: "A publicar", cls: "bg-[color:var(--warning-bg)] text-[color:var(--warning-fg)]" },
  PROCESSING: { label: "O Instagram está a processar", cls: "bg-[color:var(--warning-bg)] text-[color:var(--warning-fg)]" },
  PUBLISHED: { label: "Publicado", cls: "bg-[color:var(--success-bg)] text-[color:var(--success-fg)]" },
  FAILED: { label: "Falhou", cls: "bg-[color:var(--danger-bg)] text-[color:var(--danger-fg)]" },
  CANCELLED: { label: "Cancelado", cls: "bg-cloud text-mute" },
  APP: { label: "Por agendar", cls: "bg-[color:var(--warning-bg)] text-[color:var(--warning-fg)]" },
  BOOKED: { label: "Agendado ✓", cls: "bg-[color:var(--success-bg)] text-[color:var(--success-fg)]" },
};

const ERRORS: Record<string, string> = {
  config: "Faltam as chaves do Instagram na Vercel (INSTAGRAM_APP_ID e INSTAGRAM_APP_SECRET). Vê o passo 2 abaixo.",
  state: "Não deu para confirmar o login do Instagram (expirou ou foi aberto noutro browser). Tenta outra vez.",
  token: "O Instagram não aceitou o login.",
  access_denied: "O login no Instagram foi cancelado.",
};

const btn =
  "inline-flex h-8 items-center rounded-md border border-line px-3 font-mono text-[10px] uppercase tracking-[0.1em] text-ink transition-colors hover:bg-cloud";
const solid =
  "inline-flex h-10 items-center rounded-md bg-ink px-4 font-mono text-[11px] uppercase tracking-[0.1em] text-on-ink hover:bg-ink-2";

function lisbon(d: Date): string {
  return d.toLocaleString("pt-PT", {
    timeZone: "Europe/Lisbon",
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Request time (server component; read once per request). */
function requestTime(): number {
  return Date.now();
}

function Fold({ title, open, children, id }: { title: string; open?: boolean; children: ReactNode; id?: string }) {
  return (
    <details id={id} open={open} className="group rounded-2xl border border-line bg-card admin-shadow">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 text-sm font-semibold text-ink">
        {title}
        <span className="font-mono text-[11px] text-faint transition-transform group-open:rotate-90">›</span>
      </summary>
      <div className="border-t border-line px-5 py-5">{children}</div>
    </details>
  );
}

type Post = Awaited<ReturnType<typeof prisma.instagramPost.findMany>>[number];

/** The Instagram part of Admin → Redes sociais (?tab=instagram). */
export async function InstagramTab({
  searchParams,
}: {
  searchParams: { error?: string; detail?: string; connected?: string; f?: string; url?: string; settings?: string };
}) {
  const { error, detail, connected, url: saverUrl, settings: openSettings } = searchParams;
  const filter = isBucket(searchParams.f) ? searchParams.f : null; // queue filter (?f=), same states as the calendar
  const configured = instagramConfigured();
  await ensureSchema();
  const now = requestTime();
  // One parallel round (these used to wait for each other).
  const [, status, importPrefs, access, siteSettings, account, settings, coverRows, cronRow, upcoming, failed, history, captionChips, bucketCounts, filtered] = await Promise.all([
    Promise.all([importBundledCovers(), squareQueuedIgPhotosOnce().catch(() => {})]),
    instagramStatus(),
    getImportPrefs("ig"),
    blobAccess().catch(() => "public" as const),
    getSettings(),
    getInstagramAccount(),
    getIgSettings(),
    listCovers(), // the shared TikTok cover pool
    prisma.setting.findUnique({ where: { key: CRON_SEEN_KEY } }),
    prisma.instagramPost.findMany({
      where: {
        OR: [
          { status: { in: ["SCHEDULED", "PUBLISHING", "PROCESSING"] } },
          { status: { in: ["APP", "BOOKED"] }, scheduledAt: { gte: new Date(now - 2 * 3_600_000) } },
        ],
      },
      orderBy: { scheduledAt: "asc" },
      take: 60,
    }),
    prisma.instagramPost.findMany({ where: { status: "FAILED" }, orderBy: { scheduledAt: "desc" }, take: 20 }),
    prisma.instagramPost.findMany({
      where: {
        OR: [
          { status: { in: ["PUBLISHED", "CANCELLED"] } },
          { status: { in: ["APP", "BOOKED"] }, scheduledAt: { lt: new Date(now - 2 * 3_600_000) } },
        ],
      },
      orderBy: { updatedAt: "desc" },
      take: 10,
    }),
    getCaptionChips(), // the same # / 🎁 copy buttons as the TikTok tab
    Promise.all(BUCKETS.map(([b]) => prisma.instagramPost.count({ where: igBucketWhere(b, now) }))),
    filter
      ? prisma.instagramPost.findMany({
          where: igBucketWhere(filter, now),
          orderBy: { scheduledAt: filter === "posted" || filter === "failed" ? "desc" : "asc" },
          take: 100,
        })
      : Promise.resolve([] as Post[]),
  ]);
  const covers = coverRows.map((c) => ({ id: c.id, url: mediaUrl(c.id, c.mime) }));
  const coverCount = covers.length;
  const countOf = (b: SocialBucket) => bucketCounts[BUCKETS.findIndex(([k]) => k === b)];
  const [reelSlot, carouselSlot] = await Promise.all([
    nextIgSlot("reel", now, settings.reelHours),
    nextIgSlot("carousel", now, settings.carouselHours),
  ]);
  const cronSeen = Number(cronRow?.value ?? 0);
  const clockOn = cronSeen > 0 && now - cronSeen < 20 * 60_000;
  const expiresSoon = account && account.expiresAt.getTime() - now < 3 * 86400_000;
  // Connected = the store can publish by itself. Without it (or by choice) every post
  // is prepared for the Instagram app ("APP").
  const ready = configured && !!account;
  const canAuto = ready && settings.via !== "app";
  const carouselReady = coverCount > 0;
  const last = upcoming.at(-1);
  const hm = (hs: number[]) => hs.map((h) => `${String(h).padStart(2, "0")}:00`).join(" · ");
  // Carousels waiting for the owner (APP) — "Descarregar todos", like the TikTok tab.
  const readyOf = (p: Post): ReadyPost | null =>
    p.kind !== "reel" && p.status === "APP" && p.photoIds.length
      ? { id: p.id, when: p.scheduledAt.toISOString(), caption: p.caption, photos: p.photoIds.map((id) => mediaUrl(id)) }
      : null;
  const downloadable = (filter ? filtered : upcoming).map(readyOf).filter((r): r is ReadyPost => !!r);
  // Reels waiting for the owner: every .mp4 in one tap (slot order).
  const reelVideos = (filter ? filtered : upcoming)
    .filter((p) => p.kind === "reel" && p.status === "APP" && p.videoUrl)
    .sort((a, b) => a.scheduledAt.getTime() - b.scheduledAt.getTime())
    .map((p) => blobViewUrl(p.videoUrl!));

  const wizard = (
    <SetupWizard
      done={(siteSettings["ig.setup.done"] ?? "").split(",")}
      tokenSet={status.tokenMode}
      account={account?.username ?? null}
      error={status.error}
      clockOn={clockOn}
    />
  );

  const row = (p: Post) => {
    const s = STATUS[p.status] ?? { label: p.status, cls: "bg-cloud text-mute" };
    const reel = p.kind === "reel";
    const thumb = reel ? (p.coverMediaId ? mediaUrl(p.coverMediaId) : null) : p.photoIds[0] ? mediaUrl(p.photoIds[0]) : null;
    const editable = ["SCHEDULED", "FAILED", "APP"].includes(p.status);
    return (
      <li key={p.id} className="flex flex-col gap-3 border-b border-line py-4 last:border-0 sm:flex-row sm:items-start">
        {thumb && !reel ? (
          <PostPhotos urls={p.photoIds.map((id) => mediaUrl(id))} className="h-24 w-[77px] rounded-md bg-cloud object-cover" />
        ) : thumb ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img src={sized(thumb, 240)} alt="" className="h-24 w-[77px] shrink-0 rounded-md bg-cloud object-cover" loading="lazy" />
        ) : reel && p.videoUrl ? (
          <video
            src={`${blobViewUrl(p.videoUrl)}#t=${(p.thumbOffsetMs ?? 0) / 1000 || 0.1}`}
            muted
            playsInline
            preload="metadata"
            className="h-24 w-[77px] shrink-0 rounded-md bg-cloud object-cover"
          />
        ) : (
          <div className="h-24 w-[77px] shrink-0 rounded-md bg-cloud" />
        )}
        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-medium text-ink">{lisbon(p.postedAt ?? p.scheduledAt)}</p>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-[12px] text-mute">
            <span className="rounded bg-cloud px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em] text-ink">
              {reel ? "Reel" : "Carrossel"}
            </span>
            <span className={cn("rounded px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em]", s.cls)}>{s.label}</span>
            {justAdded(p, now) && ["SCHEDULED", "APP", "BOOKED", "PUBLISHING", "PROCESSING"].includes(p.status) && (
              <span className="rounded-full bg-ink px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em] text-on-ink">Novo</span>
            )}
            {!reel && `${p.photoIds.length || "—"} fotos`}
          </p>
          <PostCaption caption={p.caption ?? ""} />
          {p.error && p.status !== "PUBLISHED" && <p className="mt-1 text-[12px] text-[color:var(--danger-fg)]">{p.error}</p>}
          <div className="mt-2 flex flex-wrap gap-2">
            {(p.status === "SCHEDULED" || p.status === "FAILED") && (
              <form action={igPublishNowAction.bind(null, p.id)}>
                <button type="submit" className={btn}>
                  {p.status === "FAILED" ? "Tentar de novo" : "Publicar já"}
                </button>
              </form>
            )}
            {p.status === "APP" && p.videoUrl && (
              <AppKit videoUrl={blobViewUrl(p.videoUrl)} />
            )}
            {p.status === "APP" && !reel && p.photoIds.length > 0 && (
              <ReadyDownload
                post={{ id: p.id, when: p.scheduledAt.toISOString(), caption: p.caption, photos: p.photoIds.map((id) => mediaUrl(id)) }}
                markDone={false}
              />
            )}
            {p.status === "APP" && (
              <form action={igBookedAction.bind(null, p.id, true)}>
                <button type="submit" className={cn(btn, "border-[color:var(--success-fg)]! text-[color:var(--success-fg)]!")}>
                  ✓ Marcar como agendado
                </button>
              </form>
            )}
            {p.status === "BOOKED" && (
              <form action={igBookedAction.bind(null, p.id, false)}>
                <button type="submit" className={btn}>
                  Desmarcar
                </button>
              </form>
            )}
            {["SCHEDULED", "FAILED", "APP", "BOOKED"].includes(p.status) && (
              <ChangeTime id={p.id} current={p.scheduledAt.toISOString()} net="ig" />
            )}
            {ready && (p.status === "SCHEDULED" || p.status === "FAILED") && (
              <form action={setModeAction.bind(null, p.id, "app")}>
                <button type="submit" className={btn}>
                  Passar para a app
                </button>
              </form>
            )}
            {ready && p.status === "APP" && (
              <form action={setModeAction.bind(null, p.id, "auto")}>
                <button type="submit" className={btn}>
                  Publicar sozinho
                </button>
              </form>
            )}
            {["SCHEDULED", "APP", "BOOKED"].includes(p.status) && <CaptionChips texts={captionChips} joined />}
            {p.status !== "PUBLISHING" && (
              <DeletePost action={igRemoveAction.bind(null, p.id)} className={cn(btn, "text-[color:var(--danger-fg)]")} />
            )}
            {p.permalink && (
              <a href={p.permalink} target="_blank" rel="noreferrer" className={btn}>
                Ver no Instagram
              </a>
            )}
          </div>
          {!reel && editable && p.photoIds.length > 0 && (
            <details className="mt-2">
              <summary className="cursor-pointer text-[12px] text-mute">Mudar capa</summary>
              <CarouselCoverEditor
                postId={p.id}
                covers={covers}
                photos={p.photoIds.slice(1).map((id) => ({ id, url: mediaUrl(id) }))}
              />
            </details>
          )}
          {reel && editable && p.videoUrl && (
            <details className="mt-2">
              <summary className="cursor-pointer text-[12px] text-mute">Mudar capa</summary>
              <CoverEditor postId={p.id} videoUrl={blobViewUrl(p.videoUrl)} offsetMs={p.thumbOffsetMs} />
            </details>
          )}
          {editable && (
            <details className="mt-2">
              <summary className="cursor-pointer text-[12px] text-mute">Mudar legenda</summary>
              <form action={setCaptionAction.bind(null, p.id)} className="mt-2 flex flex-col gap-2">
                <textarea
                  name="caption"
                  defaultValue={p.caption}
                  rows={5}
                  maxLength={2200}
                  className="rounded-md border border-line bg-paper p-3 text-[13px] text-ink focus:border-[var(--accent)] focus:outline-none"
                />
                <div>
                  <button type="submit" className={btn}>
                    Guardar legenda
                  </button>
                </div>
              </form>
            </details>
          )}

        </div>
      </li>
    );
  };

  return (
    <div className="flex flex-col gap-6">

      {error && (
        <p className="rounded-md bg-[color:var(--danger-bg)] px-4 py-3 text-[13px] text-[color:var(--danger-fg)]">
          {ERRORS[error] ?? `Erro do Instagram: ${error}`}
          {detail && <span className="mt-1 block opacity-80">{detail}</span>}
        </p>
      )}
      {connected && account && (
        <p className="rounded-md bg-[color:var(--success-bg)] px-4 py-3 text-[13px] text-[color:var(--success-fg)]">
          ✓ Conta @{account.username} ligada.
        </p>
      )}
      {expiresSoon && (
        <p className="rounded-md bg-[color:var(--warning-bg)] px-4 py-3 text-[13px] text-[color:var(--warning-fg)]">
          O login do Instagram expira em breve e não deu para o renovar sozinho.{" "}
          <a href="/api/instagram/connect" className="underline">
            Liga a conta outra vez
          </a>
          .
        </p>
      )}

      {ready ? (
        wizard
      ) : (
        <>
          <Fold title="Ligar à Meta (opcional — para a loja publicar sozinha)">{wizard}</Fold>
        </>
      )}

      <Panel title="Novo post">
        <div className="flex flex-col gap-3">
          <NewPost
            ready
            canAuto={canAuto}
            access={access}
            carousel={
              <div className="flex flex-col gap-3">
                <IgPasteBox ready={carouselReady} prefs={importPrefs} covers={covers} />
                {carouselReady && <p className="text-[12px] text-faint">Próxima vaga: {lisbon(carouselSlot)}</p>}
                {!carouselReady && (
                  <p className="text-[12px] text-faint">
                    Faltam as capas — adiciona-as em{" "}
                    <a href="?tab=instagram&settings=1#settings" className="underline">
                      Definições → Capas
                    </a>
                    .
                  </p>
                )}
              </div>
            }
          />
          <p className="text-[12px] text-faint">
            Próximo Reel: {lisbon(reelSlot)}
          </p>
        </div>
      </Panel>

      <Panel
        title="Próximos posts"
        right={
          <form action={igRefreshAction}>
            <button type="submit" className={btn}>
              Verificar agora
            </button>
          </form>
        }
      >
        <div className="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-[12px] text-mute">
          <span>
            Reels {hm(settings.reelHours)} · Carrossel {hm(settings.carouselHours)}
          </span>
          <span>
            {last ? (
              <>
                Fila cheia até: <strong className="text-ink">{lisbon(last.scheduledAt)}</strong>
              </>
            ) : (
              "Fila vazia"
            )}
          </span>
          {canAuto && (
            <span className={clockOn ? "text-[color:var(--success-fg)]" : "text-[color:var(--warning-fg)]"}>
              {clockOn ? "Relógio ligado ✓" : "⚠️ Relógio não configurado"}
            </span>
          )}
          {account && <span>Conta @{account.username}</span>}
        </div>
        <nav className="mb-3 flex flex-wrap gap-1.5" aria-label="Filtro">
          {[[null, "Todos"] as const, ...BUCKETS]
            .filter(([b]) => !b || b !== "failed" || countOf(b) > 0)
            .map(([b, label]) => (
              <Link
                key={label}
                href={b ? `/admin/social?tab=instagram&f=${b}` : "/admin/social?tab=instagram"}
                scroll={false}
                aria-current={filter === b ? "true" : undefined}
                className={cn(
                  "rounded-full border px-3 py-1 text-[13px] transition-colors",
                  filter === b ? "border-ink bg-ink text-on-ink" : "border-line text-mute hover:bg-cloud hover:text-ink",
                )}
              >
                {label}
                {b && <span className="ml-1.5 font-mono text-[11px] opacity-70">{countOf(b)}</span>}
              </Link>
            ))}
        </nav>
        {(downloadable.length > 0 || reelVideos.length > 0) && (!filter || filter === "todo") && (
          <div className="mb-3 flex flex-wrap items-center gap-3 text-[12px] text-faint">
            {reelVideos.length > 0 && <AllReels videoUrls={reelVideos} />}
            {downloadable.length > 0 && <DownloadAll posts={downloadable} markDone={false} />}
          </div>
        )}
        {filter ? (
          filtered.length === 0 ? (
            <p className="py-8 text-center text-sm text-faint">Nenhum post &quot;{BUCKETS.find(([k]) => k === filter)![1].toLowerCase()}&quot;.</p>
          ) : (
            <>
              <ul>{filtered.map(row)}</ul>
              {filtered.length === 100 && <p className="pt-2 text-[12px] text-faint">Mostra os 100 primeiros.</p>}
            </>
          )
        ) : (
          <>
            {failed.length > 0 && <ul className="mb-4 rounded-md border border-[color:var(--danger-bg)] px-3">{failed.map(row)}</ul>}
            {upcoming.length > 0 ? (
              <ul>{newestOnTop(upcoming, now).map(row)}</ul>
            ) : (
              <p className="py-8 text-center text-sm text-faint">Nada na fila. Junta um vídeo ou um carrossel acima.</p>
            )}
            {history.length > 0 && (
              <details className="mt-4">
                <summary className="cursor-pointer text-[13px] text-mute">Anteriores ({history.length})</summary>
                <ul className="mt-2">{history.map(row)}</ul>
              </details>
            )}
          </>
        )}
      </Panel>

      <Fold title="Definições" open={!!openSettings} id="settings">
        <form action={igSaveSettingsAction} className="flex flex-col gap-4">
          {ready ? (
            <fieldset className="flex flex-col gap-2 text-[13px] text-mute">
              <legend className="mb-1">Como publicar</legend>
              <label className="flex items-start gap-2">
                <input type="radio" name="via" value="auto" defaultChecked={canAuto} className="mt-0.5 h-4 w-4 accent-[var(--accent)]" />
                <span>
                  <span className="text-ink">A loja publica sozinha</span> (pela ligação à Meta).
                </span>
              </label>
              <label className="flex items-start gap-2">
                <input type="radio" name="via" value="app" defaultChecked={!canAuto} className="mt-0.5 h-4 w-4 accent-[var(--accent)]" />
                <span>
                  <span className="text-ink">Eu agendo</span> (Business Suite / app do Instagram).
                </span>
              </label>
            </fieldset>
          ) : (
            <p className="text-[13px] text-mute">
              Como publicar: <span className="text-ink">tu, na app do Instagram</span> (a loja ainda não está ligada à Meta).
            </p>
          )}
          <label className="flex flex-col gap-1.5 text-[13px] text-mute">
            Legenda dos Reels (até 2200 caracteres, máx. 30 hashtags)
            <textarea name="reelCaption" defaultValue={settings.reelCaption} rows={5} maxLength={2200} className="rounded-md border border-line bg-paper p-3 text-[14px] text-ink focus:border-[var(--accent)] focus:outline-none" />
          </label>
          <label className="flex flex-col gap-1.5 text-[13px] text-mute">
            Legenda dos carrosséis
            <textarea name="caption" defaultValue={settings.caption} rows={5} maxLength={2200} className="rounded-md border border-line bg-paper p-3 text-[14px] text-ink focus:border-[var(--accent)] focus:outline-none" />
          </label>
          <div className="flex flex-wrap gap-4">
            <label className="flex flex-col gap-1.5 text-[13px] text-mute">
              Horas dos 2 Reels do dia (Lisboa) — sempre 2
              <input name="reelHours" defaultValue={settings.reelHours.join(", ")} className="h-10 max-w-xs rounded-md border border-line bg-paper px-3 text-[14px] text-ink focus:border-[var(--accent)] focus:outline-none" />
            </label>
            <label className="flex flex-col gap-1.5 text-[13px] text-mute">
              Hora do carrossel do dia (Lisboa) — sempre 1
              <input name="carouselHours" defaultValue={settings.carouselHours.join(", ")} className="h-10 max-w-xs rounded-md border border-line bg-paper px-3 text-[14px] text-ink focus:border-[var(--accent)] focus:outline-none" />
            </label>
          </div>
          <label className="flex flex-col gap-1.5 text-[13px] text-mute">
            @ da tua conta TikTok (opcional — vídeos de outras contas são aceites, só mostram um lembrete de crédito)
            <input name="tiktokHandle" defaultValue={settings.tiktokHandle ? `@${settings.tiktokHandle}` : ""} placeholder="@aconta" className="h-10 max-w-xs rounded-md border border-line bg-paper px-3 text-[14px] text-ink focus:border-[var(--accent)] focus:outline-none" />
          </label>
          <div>
            <button type="submit" className={solid}>
              Guardar
            </button>
          </div>
        </form>
        <div className="mt-8 flex flex-col gap-8 border-t border-line pt-6">
          <CaptionChipsEdit texts={captionChips} />
          <div>
            <p className="mb-3 font-mono text-[11px] uppercase tracking-[0.12em] text-mute">Capas (as mesmas do TikTok)</p>
            <CoverPool covers={covers} />
          </div>
        </div>
        {account && status.tokenMode && (
          <p className="mt-6 border-t border-line pt-4 text-[13px] text-mute">
            Conta ligada: <span className="text-ink">@{account.username}</span> (chave na Vercel, não expira). Para desligar, apaga{" "}
            <code className="rounded bg-cloud px-1 text-ink">INSTAGRAM_ACCESS_TOKEN</code> na Vercel.
          </p>
        )}
        {account && !status.tokenMode && (
          <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-line pt-4 text-[13px] text-mute">
            Conta ligada: <span className="text-ink">@{account.username}</span> · login válido até {lisbon(account.expiresAt)} (renova
            sozinho)
            <form action={igDisconnectAction}>
              <button type="submit" className={btn}>
                Desligar
              </button>
            </form>
          </div>
        )}
      </Fold>

      <Fold title="Descarregar fotos de um carrossel" open={!!saverUrl}>
        <p className="mb-4 text-[12px] leading-relaxed text-faint">
          Só para guardar as fotos no telemóvel/computador (não agenda nada). No telemóvel, &ldquo;Guardar tudo&rdquo; abre o menu de
          partilha → &ldquo;Guardar imagens&rdquo;; no computador descarrega um .zip.
        </p>
        <TikTokSaver initialUrl={saverUrl} />
      </Fold>
    </div>
  );
}
