import type { ReactNode } from "react";
import { prisma } from "@/lib/prisma";
import { ensureSchema } from "@/lib/db-bootstrap";
import {
  CRON_SEEN_KEY,
  getAccount,
  INBOX_MODE_KEY,
  getCreatorInfo,
  PRIVACY_LABELS,
  tiktokConfigured,
  tiktokRedirectUri,
  type CreatorInfo,
} from "@/lib/tiktok-post";
import {
  getCaptionChips,
  getCarouselSettings,
  getImportPrefs,
  importBundledCovers,
  listCovers,
  mediaUrl,
  nextSlot,
  queueEnd,
  releaseStaleCleaning,
} from "@/lib/tiktok-carousel";
import { CaptionChips } from "./CaptionChips";
import { DeletePost } from "./DeletePost";
import { PostCaption } from "./PostCaption";
import { PostPhotos } from "./PostPhotos";
import { cn } from "@/lib/cn";
import { Panel } from "../_components/ui";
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
import { ScheduleForm } from "./ScheduleForm";
import { blobAccess } from "@/lib/blob-access";
import { TikTokSaver } from "./TikTokSaver";
import { justAdded, newestOnTop } from "@/lib/social";
import { ChangeTime, CopyButton, CoverPool, DownloadAll, PasteBox, ReadyDownload, SendToTikTok, type ReadyPost } from "./CarouselTools";
import {
  deleteTikTokPostAction,
  markBookedAction,
  disconnectTikTokAction,
  postNowAction,
  refreshQueueAction,
  saveCarouselSettingsAction,
} from "./actions";


const STATUS: Record<string, { label: string; cls: string }> = {
  SCHEDULED: { label: "Agendado", cls: "bg-[color:var(--accent-soft)] text-ink" },
  UPLOADING: { label: "A enviar", cls: "bg-[color:var(--warning-bg)] text-[color:var(--warning-fg)]" },
  PROCESSING: { label: "O TikTok está a processar", cls: "bg-[color:var(--warning-bg)] text-[color:var(--warning-fg)]" },
  EXPORTED: { label: "Descarregado — falta agendar", cls: "bg-[color:var(--warning-bg)] text-[color:var(--warning-fg)]" },
  BOOKED: { label: "Agendado no TikTok Studio ✓", cls: "bg-[color:var(--success-bg)] text-[color:var(--success-fg)]" },
  INBOX: { label: "Na tua caixa do TikTok — falta publicar", cls: "bg-[color:var(--warning-bg)] text-[color:var(--warning-fg)]" },
  PUBLISHED: { label: "Publicado", cls: "bg-[color:var(--success-bg)] text-[color:var(--success-fg)]" },
  FAILED: { label: "Falhou", cls: "bg-[color:var(--danger-bg)] text-[color:var(--danger-fg)]" },
  CANCELLED: { label: "Cancelado", cls: "bg-cloud text-mute" },
};

const ERRORS: Record<string, string> = {
  config: "Faltam as chaves do TikTok na Vercel (TIKTOK_CLIENT_KEY e TIKTOK_CLIENT_SECRET). Vê o passo 1 abaixo.",
  state: "Não deu para confirmar o login do TikTok (expirou ou foi aberto noutro browser). Tenta outra vez.",
  token: "O TikTok não aceitou o login. Confirma as chaves e o Redirect URI e tenta outra vez.",
  client_key: "O TikTok recusou o Client key. Usa o Client key da Sandbox, sem espaços.",
  access_denied: "O login no TikTok foi cancelado.",
};

const btn =
  "inline-flex h-8 items-center rounded-full border border-white/10 bg-white/[0.04] px-3 text-[12px] text-ink transition-colors hover:bg-white/[0.09]";
const solid =
  "inline-flex h-10 items-center rounded-md bg-ink px-4 font-mono text-[11px] uppercase tracking-[0.1em] text-on-ink hover:bg-ink-2";

/** Request time (server component; read once per request). */
function requestTime(): number {
  return Date.now();
}

function ago(ms: number): string {
  const min = Math.round(ms / 60_000);
  if (min < 1) return "agora mesmo";
  if (min < 60) return `há ${min} min`;
  const h = Math.round(min / 60);
  return h < 48 ? `há ${h} h` : `há ${Math.round(h / 24)} dias`;
}

function Step({ done, n, title, children }: { done: boolean; n: number; title: string; children?: ReactNode }) {
  return (
    <li className="flex gap-3">
      <span
        className={cn(
          "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono text-[11px]",
          done ? "bg-[color:var(--success-bg)] text-[color:var(--success-fg)]" : "bg-ink text-on-ink",
        )}
      >
        {done ? "✓" : n}
      </span>
      <div className="min-w-0 flex-1">
        <p className={cn("text-[14px] font-medium", done ? "text-mute line-through decoration-1" : "text-ink")}>{title}</p>
        {!done && children && <div className="mt-1.5 text-[13px] leading-relaxed text-mute">{children}</div>}
      </div>
    </li>
  );
}

function Fold({ title, open, children, id }: { title: string; open?: boolean; children: ReactNode; id?: string }) {
  return (
    <details id={id} open={open} className="group sx-card">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 text-sm font-semibold text-ink">
        {title}
        <span className="font-mono text-[11px] text-faint transition-transform group-open:rotate-90">›</span>
      </summary>
      <div className="border-t border-line px-5 py-5">{children}</div>
    </details>
  );
}

/** The TikTok part of Admin → Redes sociais (?tab=tiktok). */
export async function TikTokTab({
  searchParams,
  nav,
}: {
  searchParams: { error?: string; connected?: string; saved?: string; settings?: string; url?: string; post?: string };
  nav: ReactNode;
}) {
  const { error, connected, saved, settings: openSettings, url: saverUrl, post: selectedId } = searchParams;
  const configured = tiktokConfigured();
  await ensureSchema();
  const account = configured ? await getAccount() : null;
  let creator: CreatorInfo | null = null;
  let creatorError: string | null = null;
  if (account) {
    try {
      creator = await getCreatorInfo();
    } catch (e) {
      creatorError = e instanceof Error ? e.message : String(e);
    }
  }

  const now = requestTime();
  await importBundledCovers(); // covers sent in chat (public/tiktok-covers), once each
  await releaseStaleCleaning().catch(() => {});
  const [auto, coverRows, slot, end, flags, upcoming, failed, history, inboxPosts] = await Promise.all([
    getCarouselSettings(),
    listCovers(),
    nextSlot(now),
    queueEnd(),
    prisma.setting.findMany({ where: { key: { in: [CRON_SEEN_KEY, INBOX_MODE_KEY] } } }),
    prisma.tikTokPost.findMany({
      where: {
        OR: [
          { status: { in: ["SCHEDULED", "UPLOADING", "PROCESSING"] } },
          { status: { in: ["EXPORTED", "BOOKED"] }, scheduledAt: { gte: new Date(now - 2 * 3_600_000) } },
        ],
      },
      orderBy: { scheduledAt: "asc" },
      take: 200,
    }),
    prisma.tikTokPost.findMany({ where: { status: "FAILED" }, orderBy: { scheduledAt: "desc" }, take: 20 }),
    prisma.tikTokPost.findMany({
      where: {
        OR: [
          { status: { in: ["PUBLISHED", "CANCELLED"] } },
          { status: { in: ["EXPORTED", "BOOKED"] }, scheduledAt: { lt: new Date(now - 2 * 3_600_000) } },
        ],
      },
      orderBy: { scheduledAt: "desc" },
      take: 15,
    }),
    prisma.tikTokPost.findMany({ where: { status: "INBOX" }, orderBy: { scheduledAt: "desc" }, take: 30 }),
  ]);
  const covers = coverRows.map((c) => ({ id: c.id, url: mediaUrl(c.id, c.mime) }));
  const flag = (k: string) => Number(flags.find((f) => f.key === k)?.value || 0);
  const cronSeen = flag(CRON_SEEN_KEY);
  const clockOn = cronSeen > 0 && now - cronSeen < 20 * 60_000;
  const inboxMode = flag(INBOX_MODE_KEY) > 0;
  const allIds = [...inboxPosts, ...upcoming, ...failed, ...history].flatMap((p) => p.photoIds);
  const media = new Map(
    (await prisma.tikTokMedia.findMany({ where: { id: { in: allIds } }, select: { id: true, mime: true } })).map((m) => [
      m.id,
      mediaUrl(m.id, m.mime),
    ]),
  );

  const ready_ = (p: (typeof upcoming)[number]): ReadyPost | null => {
    if (p.kind !== "photo" || p.photoIds.length < 2) return null;
    const photos = p.photoIds.map((id) => media.get(id)).filter((u): u is string => !!u);
    return photos.length ? { id: p.id, when: p.scheduledAt.toISOString(), caption: p.caption, photos } : null;
  };
  const downloadable = upcoming.filter((p) => p.status === "SCHEDULED").map(ready_).filter((r): r is ReadyPost => !!r);
  // Read fresh (not the 5-min settings cache): the mode can have just been switched to TikTok Studio.
  const manualMode = (await prisma.setting.findUnique({ where: { key: "tt.mode" } }))?.value === "manual";

  const cronSecret = process.env.CRON_SECRET ?? "";
  const cronUrl = `https://www.k0bra.store/api/cron/tiktok?key=${encodeURIComponent(cronSecret)}`;
  const linked = configured && !!account && !!creator;
  const canSend = configured && !!account; // send to the TikTok inbox (errors show on the post)
  const lastTarget = (await prisma.setting.findUnique({ where: { key: "tt.pasteTarget" } }))?.value;
  const captionChips = await getCaptionChips();
  // TikTok Studio mode only needs the covers: nothing is sent to TikTok from here.
  const ready = covers.length > 0 && (manualMode || linked);
  const hoursText = auto.hours.map((h) => `${String(h).padStart(2, "0")}:00`).join(" · ");

  const clockGuide = (
    <ol className="list-decimal space-y-1.5 pl-5">
      {!cronSecret && (
        <li>
          Na Vercel → Settings → Environment Variables, cria <span className="font-mono text-ink">CRON_SECRET</span> com uma
          palavra-passe comprida qualquer e faz Redeploy. Depois volta aqui.
        </li>
      )}
      {cronSecret && (
        <>
          <li>
            Carrega em <CopyButton value={cronUrl} label="Copiar link do relógio" /> (o link tem uma chave secreta — não o
            partilhes).
          </li>
          <li>
            Abre <span className="text-ink">cron-job.org</span> → cria conta grátis → <span className="text-ink">Create cronjob</span>.
          </li>
          <li>
            Em <span className="text-ink">URL</span> cola o link. Em <span className="text-ink">Execution schedule</span> escolhe{" "}
            <span className="text-ink">Every 5 minutes</span>. Carrega em <span className="text-ink">Create</span>.
          </li>
          <li>Em 5 minutos esta aba passa a mostrar &ldquo;Relógio ligado ✓&rdquo;.</li>
        </>
      )}
    </ol>
  );

  const statusOf = (p: (typeof upcoming)[number]) =>
    manualMode && p.status === "SCHEDULED"
      ? { label: "Por descarregar", cls: "bg-[color:var(--warning-bg)] text-[color:var(--warning-fg)]" }
      : (STATUS[p.status] ?? { label: p.status, cls: "bg-cloud text-mute" });
  const whenOf = (p: (typeof upcoming)[number]) => (p.status === "PUBLISHED" || p.status === "INBOX" ? (p.postedAt ?? p.scheduledAt) : p.scheduledAt);
  const isFresh = (p: (typeof upcoming)[number]) =>
    justAdded(p, now) && ["SCHEDULED", "EXPORTED", "BOOKED", "UPLOADING", "PROCESSING"].includes(p.status);
  const photosOf = (p: (typeof upcoming)[number]) => p.photoIds.map((id) => media.get(id)).filter((u): u is string => !!u);

  /** Every action on a post (shown in the big middle tile). */
  const postActions = (p: (typeof upcoming)[number]) => {
    const canBook = p.kind === "photo" && (p.status === "EXPORTED" || (manualMode && p.status === "SCHEDULED"));
    return (
      <div className="flex flex-wrap items-center gap-2">
        {((p.status === "SCHEDULED" && !manualMode) || p.status === "FAILED") && (
          <form action={postNowAction.bind(null, p.id)}>
            <button type="submit" className={btn}>
              {p.status === "FAILED" ? "Tentar de novo" : "Publicar já"}
            </button>
          </form>
        )}
        {(p.status === "SCHEDULED" || p.status === "EXPORTED" || p.status === "INBOX") && ready_(p) && (
          <ReadyDownload post={ready_(p)!} markDone={manualMode && p.status !== "INBOX"} />
        )}
        {canBook && (
          <form action={markBookedAction.bind(null, p.id, true)}>
            <button type="submit" className={cn(btn, "border-[color:var(--success-fg)]! text-[color:var(--success-fg)]!")}>
              ✓ Marcar como agendado
            </button>
          </form>
        )}
        {p.status === "BOOKED" && (
          <form action={markBookedAction.bind(null, p.id, false)}>
            <button type="submit" className={btn}>
              Desmarcar
            </button>
          </form>
        )}
        {["SCHEDULED", "EXPORTED", "BOOKED", "FAILED"].includes(p.status) && <ChangeTime id={p.id} current={p.scheduledAt.toISOString()} />}
        {manualMode && canSend && p.kind === "photo" && (p.status === "SCHEDULED" || p.status === "EXPORTED") && <SendToTikTok id={p.id} />}
        {p.status === "PUBLISHED" && p.postId && account && (
          <a href={`https://www.tiktok.com/@${creator?.username || "i"}/photo/${p.postId}`} target="_blank" rel="noreferrer" className={btn}>
            Ver no TikTok
          </a>
        )}
        {!["UPLOADING", "PROCESSING"].includes(p.status) && (
          <DeletePost action={deleteTikTokPostAction.bind(null, p.id)} className={cn(btn, "text-[color:var(--danger-fg)]")} />
        )}
      </div>
    );
  };

  // The post opened in the queue: the one tapped (?post=), else the one just pasted, else the next one.
  const everyPost = [...failed, ...inboxPosts, ...upcoming, ...history];
  const selected =
    everyPost.find((p) => p.id === selectedId) ?? upcoming.find((p) => isFresh(p)) ?? failed[0] ?? upcoming[0] ?? null;
  const hrefOf = (id: string) => `/admin/social?tab=tiktok&post=${id}`;

  /** Done (agendado / publicado / sai sozinho) · ready (falta agendar / publicar) · todo (por descarregar) · failed. */
  const stateOf = (p: { status: string }): CellState =>
    p.status === "FAILED"
      ? "failed"
      : p.status === "EXPORTED" || p.status === "INBOX"
        ? "ready"
        : p.status === "SCHEDULED" && manualMode
          ? "todo"
          : "done";

  /** Opened post: its photos, caption and every action. */
  const opened = (p: (typeof upcoming)[number]) => {
    const photos = photosOf(p);
    const late = !manualMode && p.status === "SCHEDULED" && p.scheduledAt.getTime() < now - 10 * 60_000;
    return (
      <div className="flex flex-col gap-3">
        {photos.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-hidden">
            <PostPhotos urls={photos} className="h-24 w-[54px] rounded-xl bg-cloud object-cover" />
            {photos.slice(1, 6).map((u) => (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img key={u} src={u} alt="" loading="lazy" className="h-16 w-9 shrink-0 rounded-lg bg-cloud object-cover opacity-80" />
            ))}
          </div>
        )}
        <p className="text-[12px] text-mute">
          {p.kind === "photo" ? `Carrossel · ${p.photoIds.length || "—"} fotos` : "Vídeo"}
          {!manualMode && ` · ${PRIVACY_LABELS[p.privacyLevel] ?? p.privacyLevel}`}
        </p>
        {late && <p className="text-[12px] text-[color:var(--warning-fg)]">Atrasado — liga o relógio</p>}
        <PostCaption caption={p.caption ?? ""} />
        {p.error && p.status !== "PUBLISHED" && <p className="break-words text-[12px] text-[color:var(--danger-fg)]">{p.error}</p>}
        {postActions(p)}
      </div>
    );
  };

  const item = (p: (typeof upcoming)[number]) => (
    <QueueItem
      key={p.id}
      href={hrefOf(p.id)}
      title={shortWhen(whenOf(p))}
      sub={statusOf(p).label}
      state={stateOf(p)}
      fresh={isFresh(p)}
      selected={selected?.id === p.id}
      thumb={p.kind === "photo" ? media.get(p.photoIds[0]) : null}
    >
      {opened(p)}
    </QueueItem>
  );

  // Numbers + the 2-week map.
  const today = lisbonDay(now);
  const perDay = auto.hours.length;
  const weekRows = await prisma.tikTokPost.findMany({
    where: { status: { not: "CANCELLED" }, scheduledAt: { gte: new Date(now - 8 * 86_400_000), lte: new Date(now + 16 * 86_400_000) } },
    select: { id: true, status: true, scheduledAt: true, postedAt: true, kind: true },
  });
  const dashPosts: DashPost[] = weekRows.map((p) => {
    const at = p.status === "PUBLISHED" || p.status === "INBOX" ? (p.postedAt ?? p.scheduledAt) : p.scheduledAt;
    return { id: p.id, at, state: stateOf(p), label: `${p.kind === "photo" ? "Carrossel" : "Vídeo"} · ${slotParts(at, now).time}`, href: hrefOf(p.id) };
  });
  const todayCount = dashPosts.filter((p) => lisbonDay(p.at) === today).length;
  const next = slotParts(slot, now);
  const count = (st: CellState) => upcoming.filter((p) => stateOf(p) === st).length + (st === "ready" ? inboxPosts.length : 0);
  const pending = manualMode ? count("ready") + count("todo") : inboxPosts.length;

  return (
    <>
      <TopBar nav={nav}>
        {!manualMode && <Chip tone={clockOn ? "orange" : "warn"}>{clockOn ? "Relógio ligado ✓" : "Relógio desligado"}</Chip>}
        {account && creator?.username && <Chip>@{creator.username}</Chip>}
      </TopBar>

      {error && (
        <p className="rounded-lg border border-[color:var(--danger-border)] bg-[color:var(--danger-bg)] px-4 py-3 text-[13px] text-[color:var(--danger-fg)]">
          {ERRORS[error] ?? `Erro do TikTok: ${error}`}
        </p>
      )}
      {(connected || saved) && (
        <p className="inline-flex rounded-full bg-[color:var(--success-bg)] px-3 py-1 font-mono text-[11px] uppercase tracking-[0.08em] text-[color:var(--success-fg)]">
          {connected ? "Conta do TikTok ligada ✓" : "Definições guardadas ✓"}
        </p>
      )}

        {/* 1 — Setup guide, only until everything is ready */}
        {(!ready || (!manualMode && !clockOn)) && (
          <Panel title={ready ? "Falta só um passo" : "Configurar (só uma vez)"}>
            <ol className="flex flex-col gap-4">
              <Step done={configured} n={1} title="Chaves do TikTok na Vercel">
                Na Vercel → Settings → Environment Variables cria <span className="font-mono text-ink">TIKTOK_CLIENT_KEY</span> e{" "}
                <span className="font-mono text-ink">TIKTOK_CLIENT_SECRET</span> (developers.tiktok.com → a tua app → Sandbox) e faz
                Redeploy. O Redirect URI da app tem de ser <span className="font-mono text-ink">{tiktokRedirectUri()}</span>.
              </Step>
              <Step done={!!account && !!creator} n={2} title="Ligar a conta do TikTok da loja">
                {creatorError && <p className="mb-2 text-[color:var(--danger-fg)]">O TikTok não respondeu: {creatorError}. Liga outra vez.</p>}
                {configured && (
                  // eslint-disable-next-line @next/next/no-html-link-for-pages
                  <a href="/api/tiktok/connect" className={solid}>
                    Ligar conta do TikTok
                  </a>
                )}
              </Step>
              <Step done={covers.length > 0} n={3} title="Enviar as capas">
                Abre <a href="?tab=tiktok&settings=1#covers" className="text-ink underline">Definições → Capas</a> e adiciona as imagens (ex.: as tuas 10
                capas). Cada carrossel começa com uma delas.
              </Step>
              <Step done={clockOn} n={4} title="Ligar o relógio automático (para publicar à hora certa, mesmo de noite)">
                <p className="mb-2">
                  Sem isto, os posts só saem quando alguém abre a loja ou o admin — de madrugada podem atrasar.
                  {cronSeen > 0 && ` Última vez que o relógio chamou: ${ago(now - cronSeen)}.`}
                </p>
                {clockGuide}
              </Step>
            </ol>
          </Panel>
        )}



      <div className={DASH}>
        <div className={DASH_LEFT}>
          <div className={cn(ORDER.stats, "grid grid-cols-2 gap-3 xl:grid-cols-4")}>
            <StatCard hero icon={Icon.clock} label="Próxima vaga" value={next.time} badge={next.day} />
            <StatCard
              icon={Icon.day}
              label="Hoje"
              value={`${todayCount}/${perDay}`}
              badge={todayCount >= perDay ? "completo ✓" : `faltam ${perDay - todayCount}`}
              progress={{ done: todayCount, total: perDay }}
            />
            <StatCard icon={Icon.stack} label="Na fila" value={upcoming.length} badge={end ? `até ${slotParts(end, now).day}` : "vazia"} />
            <StatCard
              icon={Icon.alert}
              label={manualMode ? "Falta agendar" : "Na caixa"}
              value={pending}
              badge={pending ? "a fazer" : "tudo feito"}
              progress={{ done: Math.max(0, upcoming.length - pending), total: Math.min(6, Math.max(upcoming.length, 1)) }}
            />
          </div>

          <div className={DASH_ROW}>
            <Card title="Novo carrossel" className={ORDER.post}>
          <PasteBox
            ready={ready}
            prefs={await getImportPrefs("tt")}
            studio={manualMode}
            canDraft={canSend}
            last={lastTarget === "drafts" || lastTarget === "schedule" ? lastTarget : undefined}
          />
          <div className="mt-3">
            <CaptionChips texts={captionChips} />
          </div>
          {manualMode && configured && !account && (
            // eslint-disable-next-line @next/next/no-html-link-for-pages
            <a href="/api/tiktok/connect" className="mt-2 inline-block text-[12px] text-mute underline">
              Ligar a conta do TikTok para poder enviar para lá
            </a>
          )}
          {!ready && <p className="mt-2 text-[12px] text-faint">Termina os passos de configuração acima para começar.</p>}
          {manualMode && (
            <p className="mt-3 text-[12px] text-faint">
              Descarregar →{" "}
              <a href="https://www.tiktok.com/tiktokstudio/upload" target="_blank" rel="noreferrer" className="underline">
                TikTok Studio
              </a>{" "}
              → Agendar → ✓ Marcar como agendado
            </p>
          )}
          {inboxMode && account && !manualMode && (
            <div className="mt-4 rounded-md bg-[color:var(--warning-bg)] px-4 py-3 text-[13px] leading-relaxed text-[color:var(--warning-fg)]">
              <p className="font-semibold">Falta 1 toque teu em cada post.</p>
              <p className="mt-1">
                O TikTok não deixa uma ferramenta publicar sozinha na conta da própria loja, por isso à hora marcada o carrossel chega
                pronto à tua <strong>caixa do TikTok</strong> (notificação no telemóvel). Abre a notificação → confirma que está em{" "}
                <strong>&ldquo;Todos&rdquo;</strong> → <strong>Publicar</strong>.
              </p>
            </div>
          )}
            </Card>
            <Card title="Semana" right={<Chip>{perDay} por dia</Chip>} className={ORDER.week}>
              <WeekHeat hours={auto.hours} posts={dashPosts} now={now} />
            </Card>
          </div>

          <Card title="Hoje" right={<span className="text-[12px] text-faint">{hoursText}</span>} className={ORDER.today}>
            <TodayLine hours={auto.hours} posts={dashPosts} now={now} />
          </Card>

          <div className={cn(ORDER.extra, "flex flex-col gap-3")}>
        {/* 4 — Settings (collapsed) */}
        <Fold title="Definições" open={!!openSettings || !!saved} id="settings">
          <div className="flex flex-col gap-8">
            <form action={saveCarouselSettingsAction} className="flex flex-col gap-4">
              <label className="flex flex-col gap-1.5">
                <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-faint">
                  Legenda (igual em todos) — a 1.ª linha é o título (máx. 90)
                </span>
                <textarea
                  name="caption"
                  rows={3}
                  defaultValue={auto.caption}
                  className="rounded-md border border-line bg-paper px-3 py-2 text-sm leading-relaxed text-ink focus:border-[var(--accent)] focus:outline-none"
                />
              </label>
              <fieldset className="flex flex-col gap-2">
                <legend className="mb-1 font-mono text-[10px] uppercase tracking-[0.12em] text-faint">Como publicar</legend>
                <label className="flex items-start gap-2.5 text-[13px] text-ink">
                  <input type="radio" name="mode" value="inbox" defaultChecked={!manualMode} className="mt-0.5 h-4 w-4 accent-[var(--accent)]" />
                  <span>
                    Caixa do TikTok <span className="text-faint">— à hora marcada chega ao teu TikTok e carregas em Publicar (1 toque)</span>
                  </span>
                </label>
                <label className="flex items-start gap-2.5 text-[13px] text-ink">
                  <input type="radio" name="mode" value="manual" defaultChecked={manualMode} className="mt-0.5 h-4 w-4 accent-[var(--accent)]" />
                  <span>
                    TikTok Studio <span className="text-faint">— a loja não envia nada; descarregas e agendas tu no TikTok Studio</span>
                  </span>
                </label>
              </fieldset>
              <label className="flex flex-col gap-1.5">
                <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-faint">Horários dos 5 carrosséis do dia (hora de Lisboa) — sempre 5</span>
                <input
                  name="hours"
                  defaultValue={auto.hours.join(", ")}
                  inputMode="numeric"
                  className="h-10 w-64 rounded-md border border-line bg-paper px-3 text-sm text-ink focus:border-[var(--accent)] focus:outline-none"
                />
              </label>
              <div className="flex flex-wrap items-end gap-5">
                <label className="flex flex-col gap-1.5">
                  <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-faint">Quem pode ver</span>
                  <select name="privacy" defaultValue={auto.privacy} className="h-10 rounded-md border border-line bg-paper px-3 text-sm text-ink">
                    {["PUBLIC_TO_EVERYONE", "FOLLOWER_OF_CREATOR", "MUTUAL_FOLLOW_FRIENDS", "SELF_ONLY"].map((o) => (
                      <option key={o} value={o}>
                        {PRIVACY_LABELS[o]}
                      </option>
                    ))}
                  </select>
                </label>
                <label className={cn("flex h-10 items-center gap-2.5 text-[13px]", creator?.commentDisabled ? "text-faint" : "text-ink")}>
                  <input name="allowComment" type="checkbox" defaultChecked={auto.allowComment} disabled={creator?.commentDisabled} className="h-4 w-4 accent-[var(--accent)]" />
                  Permitir comentários
                </label>
                <label className="flex h-10 items-center gap-2.5 text-[13px] text-ink">
                  <input name="autoMusic" type="checkbox" defaultChecked={auto.autoMusic} className="h-4 w-4 accent-[var(--accent)]" />
                  Música automática do TikTok
                </label>
              </div>
              <p className="text-[12px] leading-relaxed text-faint">
                Ao publicar, aceitas a{" "}
                <a href="https://www.tiktok.com/legal/page/global/music-usage-confirmation/en" target="_blank" rel="noreferrer" className="underline">
                  Music Usage Confirmation
                </a>{" "}
                do TikTok. {auto.hours.length} carrosséis por dia ({hoursText}, hora de Lisboa); se cancelares um, o próximo link tapa esse
                buraco.
              </p>
              <button type="submit" className={cn(solid, "w-fit")}>
                Guardar definições
              </button>
            </form>

            <div>
              <p className="mb-3 font-mono text-[11px] uppercase tracking-[0.12em] text-mute">Capas</p>
              <CoverPool covers={covers} />
            </div>

            <div>
              <p className="mb-2 font-mono text-[11px] uppercase tracking-[0.12em] text-mute">Relógio automático</p>
              <p className="mb-2 text-[13px] text-mute">
                {clockOn
                  ? `Ligado ✓ — última chamada ${ago(now - cronSeen)}.`
                  : cronSeen
                    ? `Parado — última chamada ${ago(now - cronSeen)}. Confirma o cron-job.org.`
                    : "Ainda não configurado."}
              </p>
              {!clockOn && <div className="text-[13px] text-mute">{clockGuide}</div>}
            </div>

            {account && (
              <form action={disconnectTikTokAction} className="flex flex-wrap items-center gap-3">
                <p className="text-[13px] text-mute">
                  Conta ligada: <span className="text-ink">{creator?.nickname || account.displayName || account.openId}</span>
                  {creator?.username && <span className="text-faint"> @{creator.username}</span>}
                </p>
                <button type="submit" className={btn}>
                  Desligar
                </button>
              </form>
            )}
          </div>
        </Fold>

        {/* 5 — Extra tools (collapsed) */}
        {creator && (
          <Fold title="Agendar vídeo manualmente">
            <ScheduleForm creator={creator} access={await blobAccess().catch(() => "public" as const)} />
          </Fold>
        )}
        <Fold title="Descarregar fotos de um carrossel" open={!!saverUrl}>
          <p className="mb-4 text-[12px] leading-relaxed text-faint">
            Só para guardar as fotos no telemóvel/computador (não agenda nada). No telemóvel, &ldquo;Guardar tudo&rdquo; abre o menu
            de partilha → &ldquo;Guardar imagens&rdquo;; no computador descarrega um .zip.
          </p>
          <TikTokSaver initialUrl={saverUrl} />
        </Fold>
          </div>
        </div>

        <div className={DASH_RIGHT}>
          <Card
            title="Fila"
            className="lg:min-h-full"
            right={<span className="text-[24px] font-semibold leading-none tabular-nums text-ink">{upcoming.length + inboxPosts.length}</span>}
          >
            <StatusBar
              parts={[
                { label: "Agendado", n: count("done"), cls: "bg-[var(--sx-orange)]" },
                { label: manualMode ? "Falta agendar" : "Na caixa", n: count("ready"), cls: "bg-[var(--sx-rose)]" },
                { label: "Por descarregar", n: count("todo"), cls: "bg-[var(--sx-cream)]" },
              ]}
            />
            <div className="mt-4 mb-2 flex items-center justify-between gap-2">
              <span className="text-[14px] font-medium text-ink">Próximos</span>
              <div className="flex items-center gap-1.5">
                {downloadable.length > 0 && <DownloadAll posts={downloadable} markDone={manualMode} />}
                <form action={refreshQueueAction}>
                  <button type="submit" className={btn} title="Verificar agora" aria-label="Verificar agora">
                    ↻
                  </button>
                </form>
              </div>
            </div>
            {failed.length > 0 && <ul className="mb-2 flex flex-col gap-1">{failed.map(item)}</ul>}
            {inboxPosts.length > 0 && <ul className="mb-2 flex flex-col gap-1">{inboxPosts.map(item)}</ul>}
            {upcoming.length === 0 ? (
              <p className="py-6 text-center text-[13px] text-faint">Fila vazia. Cola um link.</p>
            ) : (
              <ul className="flex flex-col gap-1">{newestOnTop(upcoming, now).map(item)}</ul>
            )}
            {history.length > 0 && (
              <details className="mt-3 border-t border-line pt-2">
                <summary className="cursor-pointer text-[12px] text-mute">Anteriores ({history.length})</summary>
                <ul className="mt-1 flex flex-col gap-1">{history.map(item)}</ul>
              </details>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
