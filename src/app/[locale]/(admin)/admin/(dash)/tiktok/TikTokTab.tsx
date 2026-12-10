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
import { BENTO_CENTER, BENTO_EXTRA, BENTO_GRID, BENTO_LEFT, BENTO_RIGHT, Kpi, QueueCard, Tile, TopBar, lisbonDay, slotParts } from "../social/bento";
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
    <details id={id} open={open} className="group rounded-2xl border border-line bg-card admin-shadow">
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

  // The post shown big in the middle: the one tapped in the queue (?post=), else the one just pasted, else the next one.
  const everyPost = [...failed, ...inboxPosts, ...upcoming, ...history];
  const selected =
    everyPost.find((p) => p.id === selectedId) ?? newestOnTop(upcoming, now)[0] ?? failed[0] ?? inboxPosts[0] ?? history[0] ?? null;

  const detail = (p: (typeof upcoming)[number]) => {
    const s = statusOf(p);
    const photos = photosOf(p);
    const late = !manualMode && p.status === "SCHEDULED" && p.scheduledAt.getTime() < now - 10 * 60_000;
    return (
      <div className="flex min-w-0 flex-col gap-4 sm:flex-row">
        <div className="flex shrink-0 gap-2 sm:flex-col">
          {photos.length ? (
            <PostPhotos urls={photos} className="h-44 w-[99px] rounded-2xl bg-cloud object-cover lg:h-[min(13rem,calc(100dvh-19rem))] lg:w-auto lg:aspect-[9/16]" />
          ) : (
            <div className="flex h-44 w-[99px] items-center justify-center rounded-2xl bg-cloud font-mono text-[10px] text-faint">
              {p.kind === "photo" ? "—" : "vídeo"}
            </div>
          )}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <p className="text-[22px] font-semibold leading-tight tracking-tight text-ink">{lisbon(whenOf(p))}</p>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className={cn("rounded-full px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em]", s.cls)}>{s.label}</span>
            {isFresh(p) && <span className="rounded-full bg-ink px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em] text-on-ink">Novo</span>}
            <span className="text-[12px] text-faint">
              {p.kind === "photo" ? `Carrossel · ${p.photoIds.length || "—"} fotos` : "Vídeo"}
              {!manualMode && ` · ${PRIVACY_LABELS[p.privacyLevel] ?? p.privacyLevel}`}
            </span>
          </div>
          {late && <p className="text-[12px] text-[color:var(--warning-fg)]">Atrasado — liga o relógio</p>}
          <PostCaption caption={p.caption ?? ""} />
          {p.error && p.status !== "PUBLISHED" && <p className="break-words text-[12px] text-[color:var(--danger-fg)]">{p.error}</p>}
          <div className="mt-1">{postActions(p)}</div>
        </div>
      </div>
    );
  };

  const card = (p: (typeof upcoming)[number]) => {
    const s = statusOf(p);
    return (
      <QueueCard
        key={p.id}
        href={`/admin/social?tab=tiktok&post=${p.id}`}
        thumb={p.kind === "photo" ? media.get(p.photoIds[0]) : null}
        when={lisbon(whenOf(p))}
        label={s.label}
        cls={s.cls}
        fresh={isFresh(p)}
        selected={selected?.id === p.id}
      />
    );
  };

  // Key numbers for the top bar.
  const today = lisbonDay(now);
  const todayCount = [...upcoming, ...inboxPosts, ...history, ...failed].filter(
    (p) => p.status !== "CANCELLED" && lisbonDay(whenOf(p)) === today,
  ).length;
  const toBook = upcoming.filter((p) => p.status === "SCHEDULED" || p.status === "EXPORTED").length;
  const next = slotParts(slot, now);

  return (
    <>
      <TopBar nav={nav}>
        <Kpi label="Vaga" sub={next.day} value={next.time} />
        <Kpi label="Hoje" value={`${todayCount}/${auto.hours.length}`} tone={todayCount >= auto.hours.length ? "ok" : undefined} />
        <Kpi label="Fila" value={upcoming.length} sub={end ? `até ${slotParts(end, now).day}` : undefined} />
        {manualMode ? (
          <Kpi label="Agendar" value={toBook} tone={toBook ? "warn" : "ok"} />
        ) : (
          <Kpi label="Na caixa" value={inboxPosts.length} tone={inboxPosts.length ? "warn" : "ok"} />
        )}
        {failed.length > 0 && <Kpi label="Falhou" value={failed.length} tone="warn" />}
        {!manualMode && <Kpi label="Relógio" value={clockOn ? "✓" : "⚠️"} tone={clockOn ? "ok" : "warn"} />}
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


      <div className={BENTO_GRID}>
        <div className={BENTO_LEFT}>
          <Tile title="Novo carrossel">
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
          </Tile>
          <div className={BENTO_EXTRA}>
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

        <div className={BENTO_CENTER}>
          <Tile title={selected && selected.id === selectedId ? "Post" : "Próximo post"} className="lg:min-h-full">
            {selected ? detail(selected) : <p className="py-10 text-center text-sm text-faint">Nada agendado. Cola um link.</p>}
          </Tile>
        </div>

        <div className={BENTO_RIGHT}>
          <Tile
            title={`Fila (${upcoming.length})`}
            className="lg:min-h-full"
            right={
              <div className="flex items-center gap-1.5">
                {downloadable.length > 0 && <DownloadAll posts={downloadable} markDone={manualMode} />}
                <form action={refreshQueueAction}>
                  <button type="submit" className={btn} title="Verificar agora">
                    ↻
                  </button>
                </form>
              </div>
            }
          >
            <p className="mb-2 text-[11px] text-faint">{auto.hours.length} por dia · {hoursText}</p>
            {failed.length > 0 && <ul className="mb-2 flex flex-col gap-1 rounded-2xl border border-[color:var(--danger-border)] p-1">{failed.map(card)}</ul>}
            {inboxPosts.length > 0 && (
              <>
                <p className="mb-1 font-mono text-[10px] uppercase tracking-[0.1em] text-[color:var(--warning-fg)]">Na tua caixa do TikTok</p>
                <ul className="mb-2 flex flex-col gap-1">{inboxPosts.map(card)}</ul>
              </>
            )}
            {upcoming.length === 0 ? (
              <p className="py-6 text-center text-[13px] text-faint">Fila vazia.</p>
            ) : (
              <ul className="flex flex-col gap-1">{newestOnTop(upcoming, now).map(card)}</ul>
            )}
            {history.length > 0 && (
              <details className="mt-3 border-t border-line pt-2">
                <summary className="cursor-pointer text-[12px] text-mute">Anteriores ({history.length})</summary>
                <ul className="mt-1 flex flex-col gap-1">{history.map(card)}</ul>
              </details>
            )}
          </Tile>
        </div>
      </div>
    </>
  );
}
