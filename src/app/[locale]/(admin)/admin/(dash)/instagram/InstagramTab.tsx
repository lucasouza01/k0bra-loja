/* eslint-disable @next/next/no-html-link-for-pages -- /api/instagram/connect is an OAuth redirect route, not a page */
import type { ReactNode } from "react";
import { prisma } from "@/lib/prisma";
import { ensureSchema } from "@/lib/db-bootstrap";
import { CRON_SEEN_KEY } from "@/lib/tiktok-post";
import { getImportPrefs, importBundledCovers, mediaUrl } from "@/lib/tiktok-carousel";
import {
  getIgSettings,
  getInstagramAccount,
  instagramConfigured,
  instagramStatus,
  nextIgSlot,
  squareQueuedIgPhotosOnce,
} from "@/lib/instagram-post";
import { cn } from "@/lib/cn";
import {
  Card,
  Chip,
  DASH,
  DASH_LEFT,
  DASH_RIGHT,
  DASH_ROW,
  Icon,
  ORDER,
  QueueItem,
  StatCard,
  StatusBar,
  TodayLine,
  TopBar,
  WeekHeat,
  lisbonDay,
  shortWhen,
  slotParts,
  type CellState,
  type DashPost,
} from "../social/dash";
import { IgPasteBox } from "./IgPasteBox";
import { SetupWizard } from "./SetupWizard";
import { getSettings } from "@/lib/settings";
import { AppKit, CoverEditor, NewPost } from "./ReelTools";
import { ChangeTime, ReadyDownload } from "../tiktok/CarouselTools";
import { DeletePost } from "../tiktok/DeletePost";
import { PostCaption } from "../tiktok/PostCaption";
import { PostPhotos } from "../tiktok/PostPhotos";
import { justAdded, newestOnTop } from "@/lib/social";
import { blobAccess, blobViewUrl } from "@/lib/blob-access";
import {
  setCaptionAction,
  setModeAction,
  igBookedAction,
  igDisconnectAction,
  igPublishNowAction,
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
  APP: { label: "Falta agendar", cls: "bg-[color:var(--warning-bg)] text-[color:var(--warning-fg)]" },
  BOOKED: { label: "Agendado ✓", cls: "bg-[color:var(--success-bg)] text-[color:var(--success-fg)]" },
};

const ERRORS: Record<string, string> = {
  config: "Faltam as chaves do Instagram na Vercel (INSTAGRAM_APP_ID e INSTAGRAM_APP_SECRET). Vê o passo 2 abaixo.",
  state: "Não deu para confirmar o login do Instagram (expirou ou foi aberto noutro browser). Tenta outra vez.",
  token: "O Instagram não aceitou o login.",
  access_denied: "O login no Instagram foi cancelado.",
};

const btn =
  "inline-flex h-8 items-center rounded-full border border-white/10 bg-white/[0.04] px-3 text-[12px] text-ink transition-colors hover:bg-white/[0.09]";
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

function Fold({ title, open, children }: { title: string; open?: boolean; children: ReactNode }) {
  return (
    <details open={open} className="group sx-card">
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
  nav,
}: {
  searchParams: { error?: string; detail?: string; connected?: string; post?: string };
  nav: ReactNode;
}) {
  const { error, detail: errorDetail, connected, post: selectedId } = searchParams;
  const configured = instagramConfigured();
  await ensureSchema();
  await importBundledCovers();
  await squareQueuedIgPhotosOnce().catch(() => {});
  const now = requestTime();

  const status = await instagramStatus();
  const importPrefs = await getImportPrefs("ig");
  const access = await blobAccess().catch(() => "public" as const);
  const [siteSettings, account, settings, coverCount, cronRow, upcoming, failed, history] = await Promise.all([
    getSettings(),
    getInstagramAccount(),
    getIgSettings(),
    prisma.tikTokMedia.count({ where: { kind: "cover" } }),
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
  ]);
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

  const wizard = (
    <SetupWizard
      done={(siteSettings["ig.setup.done"] ?? "").split(",")}
      tokenSet={status.tokenMode}
      account={account?.username ?? null}
      error={status.error}
      clockOn={clockOn}
    />
  );

  const detail = (p: Post) => {
    const reel = p.kind === "reel";
    const thumb = reel ? (p.coverMediaId ? mediaUrl(p.coverMediaId) : null) : p.photoIds[0] ? mediaUrl(p.photoIds[0]) : null;
    const editable = ["SCHEDULED", "FAILED", "APP"].includes(p.status);
    return (
      <div className="flex min-w-0 items-start gap-3">
        {thumb && !reel ? (
          <PostPhotos urls={p.photoIds.map((id) => mediaUrl(id))} className="h-24 w-[54px] rounded-xl bg-cloud object-cover" />
        ) : thumb ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img src={thumb} alt="" className="h-24 w-[54px] shrink-0 rounded-xl bg-cloud object-cover" loading="lazy" />
        ) : reel && p.videoUrl ? (
          <video
            src={`${blobViewUrl(p.videoUrl)}#t=${(p.thumbOffsetMs ?? 0) / 1000 || 0.1}`}
            muted
            playsInline
            preload="metadata"
            className="h-24 w-[54px] shrink-0 rounded-xl bg-cloud object-cover"
          />
        ) : (
          <div className="h-24 w-[54px] shrink-0 rounded-xl bg-cloud" />
        )}
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2 text-[12px] text-mute">
            <span className="rounded-full bg-white/[0.07] px-2 py-0.5 text-[11px] text-ink">
              {reel ? "Reel" : "Carrossel"}
            </span>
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
              <AppKit videoUrl={blobViewUrl(p.videoUrl)} coverUrl={p.coverMediaId ? mediaUrl(p.coverMediaId) : null} />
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
            {p.status !== "PUBLISHING" && (
              <DeletePost action={igRemoveAction.bind(null, p.id)} className={cn(btn, "text-[color:var(--danger-fg)]")} />
            )}
            {p.permalink && (
              <a href={p.permalink} target="_blank" rel="noreferrer" className={btn}>
                Ver no Instagram
              </a>
            )}
          </div>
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
      </div>
    );
  };

  const fresh = (p: Post) => justAdded(p, now) && ["SCHEDULED", "APP", "BOOKED", "PUBLISHING", "PROCESSING"].includes(p.status);
  const thumbOf = (p: Post) => (p.kind === "reel" ? (p.coverMediaId ? mediaUrl(p.coverMediaId) : null) : p.photoIds[0] ? mediaUrl(p.photoIds[0]) : null);
  const everyPost = [...failed, ...upcoming, ...history];
  // The post opened in the queue: the one tapped (?post=), else the one just pasted, else the next one.
  const selected = everyPost.find((p) => p.id === selectedId) ?? upcoming.find(fresh) ?? failed[0] ?? upcoming[0] ?? null;
  const hrefOf = (id: string) => `/admin/social?tab=instagram&post=${id}`;
  /** Done (agendado / publicado / sai sozinho) · ready (falta agendar na app) · failed. */
  const stateOf = (p: { status: string }): CellState =>
    p.status === "FAILED" ? "failed" : p.status === "APP" ? "ready" : "done";
  const item = (p: Post) => (
    <QueueItem
      key={p.id}
      href={hrefOf(p.id)}
      title={shortWhen(p.postedAt ?? p.scheduledAt)}
      sub={`${p.kind === "reel" ? "Reel" : "Carrossel"} · ${(STATUS[p.status] ?? { label: p.status }).label}`}
      state={stateOf(p)}
      fresh={fresh(p)}
      selected={selected?.id === p.id}
      thumb={thumbOf(p)}
    >
      {detail(p)}
    </QueueItem>
  );

  const today = lisbonDay(now);
  const hours = [...settings.reelHours, ...settings.carouselHours].sort((a, b) => a - b);
  const perDay = hours.length;
  const weekRows = await prisma.instagramPost.findMany({
    where: { status: { not: "CANCELLED" }, scheduledAt: { gte: new Date(now - 8 * 86_400_000), lte: new Date(now + 16 * 86_400_000) } },
    select: { id: true, status: true, scheduledAt: true, postedAt: true, kind: true },
  });
  const dashPosts: DashPost[] = weekRows.map((p) => {
    const at = p.postedAt ?? p.scheduledAt;
    return { id: p.id, at, state: stateOf(p), label: `${p.kind === "reel" ? "Reel" : "Carrossel"} · ${slotParts(at, now).time}`, href: hrefOf(p.id) };
  });
  const todayCount = dashPosts.filter((p) => lisbonDay(p.at) === today).length;
  const toBook = upcoming.filter((p) => p.status === "APP").length;
  const nextReel = slotParts(reelSlot, now);
  const nextCarousel = slotParts(carouselSlot, now);
  const count = (st: CellState) => upcoming.filter((p) => stateOf(p) === st).length;

  return (
    <>
      <TopBar nav={nav}>
        <Chip tone={ready ? "orange" : undefined}>{ready ? "Publica sozinho" : "Publicas na app"}</Chip>
        {account && <Chip>@{account.username}</Chip>}
      </TopBar>

      {error && (
        <p className="rounded-md bg-[color:var(--danger-bg)] px-4 py-3 text-[13px] text-[color:var(--danger-fg)]">
          {ERRORS[error] ?? `Erro do Instagram: ${error}`}
          {errorDetail && <span className="mt-1 block opacity-80">{errorDetail}</span>}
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



      <div className={DASH}>
        <div className={DASH_LEFT}>
          <div className={cn(ORDER.stats, "grid grid-cols-2 gap-3 xl:grid-cols-4")}>
            <StatCard hero icon={Icon.film} label="Próximo Reel" value={nextReel.time} badge={nextReel.day} />
            <StatCard icon={Icon.stack} label="Próximo carrossel" value={nextCarousel.time} badge={nextCarousel.day} />
            <StatCard
              icon={Icon.day}
              label="Hoje"
              value={`${todayCount}/${perDay}`}
              badge={todayCount >= perDay ? "completo ✓" : `faltam ${perDay - todayCount}`}
              progress={{ done: todayCount, total: perDay }}
            />
            <StatCard
              icon={Icon.alert}
              label="Falta agendar"
              value={toBook}
              badge={last ? `fila até ${slotParts(last.scheduledAt, now).day}` : "fila vazia"}
              progress={{ done: Math.max(0, upcoming.length - toBook), total: Math.min(6, Math.max(upcoming.length, 1)) }}
            />
          </div>

          <div className={DASH_ROW}>
            <Card title="Novo post" className={ORDER.post}>
        <div className="flex flex-col gap-3">
          <NewPost
            ready
            canAuto={canAuto}
            access={access}
            carousel={
              <div className="flex flex-col gap-3">
                <IgPasteBox ready={carouselReady} prefs={importPrefs} />
                {carouselReady && <p className="text-[12px] text-faint">Próxima vaga: {lisbon(carouselSlot)}</p>}
                {!carouselReady && (
                  <p className="text-[12px] text-faint">Faltam as capas — adiciona-as na aba TikTok → Definições → Capas.</p>
                )}
              </div>
            }
          />
        </div>
            </Card>
            <Card title="Semana" right={<Chip>{settings.reelHours.length} reels + {settings.carouselHours.length} carrossel</Chip>} className={ORDER.week}>
              <WeekHeat hours={hours} posts={dashPosts} now={now} />
            </Card>
          </div>

          <Card
            title="Hoje"
            right={<span className="text-[12px] text-faint">{hours.map((h) => `${String(h).padStart(2, "0")}:00`).join(" · ")}</span>}
            className={ORDER.today}
          >
            <TodayLine hours={hours} posts={dashPosts} now={now} />
          </Card>

          <div className={cn(ORDER.extra, "flex flex-col gap-3")}>
      <Fold title="Definições">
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
      {ready ? (
        wizard
      ) : (
        <>
          <Fold title="Ligar à Meta (opcional — para a loja publicar sozinha)">{wizard}</Fold>
        </>
      )}
          </div>
        </div>

        <div className={DASH_RIGHT}>
          <Card
            title="Fila"
            className="lg:min-h-full"
            right={<span className="text-[24px] font-semibold leading-none tabular-nums text-ink">{upcoming.length}</span>}
          >
            <StatusBar
              parts={[
                { label: "Agendado", n: count("done"), cls: "bg-[var(--sx-orange)]" },
                { label: "Falta agendar", n: count("ready"), cls: "bg-[var(--sx-rose)]" },
              ]}
            />
            <p className="mt-4 mb-2 text-[14px] font-medium text-ink">Próximos</p>
            {failed.length > 0 && <ul className="mb-2 flex flex-col gap-1">{failed.map(item)}</ul>}
            {upcoming.length === 0 ? (
              <p className="py-6 text-center text-[13px] text-faint">Fila vazia. Junta um vídeo ou um carrossel.</p>
            ) : (
              <ul className="flex flex-col gap-1">{newestOnTop(upcoming, now).map(item)}</ul>
            )}
            {history.length > 0 && (
              <details className="mt-3 border-t border-line pt-2">
                <summary className="cursor-pointer text-[12px] text-mute">Publicados / cancelados ({history.length})</summary>
                <ul className="mt-1 flex flex-col gap-1">{history.map(item)}</ul>
              </details>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
