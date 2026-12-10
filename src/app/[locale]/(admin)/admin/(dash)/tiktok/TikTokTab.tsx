import type { ReactNode } from "react";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { ensureSchema } from "@/lib/db-bootstrap";
import {
  CRON_SEEN_KEY,
  getAccount,
  INBOX_MODE_KEY,
  getCreatorInfoForDisplay,
  PRIVACY_LABELS,
  tiktokConfigured,
  tiktokRedirectUri,
  type CreatorInfo,
} from "@/lib/tiktok-post";
import {
  capQueuedCarouselsOnce,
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
import { CaptionChips, CaptionChipsEdit } from "./CaptionChips";
import { DeletePost } from "./DeletePost";
import { PostCaption } from "./PostCaption";
import { PostPhotos } from "./PostPhotos";
import { cn } from "@/lib/cn";
import { Panel } from "../_components/ui";
import { ScheduleForm } from "./ScheduleForm";
import { blobAccess } from "@/lib/blob-access";
import { TikTokSaver } from "./TikTokSaver";
import { BUCKETS, isBucket, justAdded, newestOnTop, ttBucketWhere, type SocialBucket } from "@/lib/social";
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
  EXPORTED: { label: "Por agendar", cls: "bg-[color:var(--warning-bg)] text-[color:var(--warning-fg)]" },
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
}: {
  searchParams: { error?: string; connected?: string; saved?: string; settings?: string; url?: string; f?: string };
}) {
  const { error, connected, saved, settings: openSettings, url: saverUrl } = searchParams;
  const filter = isBucket(searchParams.f) ? searchParams.f : null; // queue filter (?f=), same states as the calendar
  const configured = tiktokConfigured();
  await ensureSchema();
  const now = requestTime();
  // Everything below is independent: one parallel round instead of ~10 waits in a row.
  const accountP = configured ? getAccount() : Promise.resolve(null);
  const creatorP = accountP.then(async (acc) => {
    if (!acc) return { creator: null as CreatorInfo | null, error: null as string | null };
    try {
      return { creator: await getCreatorInfoForDisplay(), error: null };
    } catch (e) {
      return { creator: null, error: e instanceof Error ? e.message : String(e) };
    }
  });
  const prepP = Promise.all([
    importBundledCovers(), // covers sent in chat (public/tiktok-covers), once each
    releaseStaleCleaning().catch(() => {}),
    capQueuedCarouselsOnce().catch(() => {}), // one-off: >12 photos → 10
  ]);
  const [account, { creator, error: creatorError }, , settingRows, captionChips, importPrefs, blobMode] = await Promise.all([
    accountP,
    creatorP,
    prepP,
    // Read fresh (not the 5-min settings cache): the mode can have just been switched to TikTok Studio.
    prisma.setting.findMany({ where: { key: { in: ["tt.mode", "tt.pasteTarget", CRON_SEEN_KEY, INBOX_MODE_KEY] } } }),
    getCaptionChips(),
    getImportPrefs("tt"),
    blobAccess().catch(() => "public" as const),
  ]);
  const settingOf = (k: string) => settingRows.find((r) => r.key === k)?.value;
  const manualMode = settingOf("tt.mode") === "manual";

  const [auto, coverRows, slot, end, upcoming, failed, history, inboxPosts, bucketCounts, filtered] = await Promise.all([
    getCarouselSettings(),
    listCovers(),
    nextSlot(now),
    queueEnd(),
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
    Promise.all(BUCKETS.map(([b]) => prisma.tikTokPost.count({ where: ttBucketWhere(b, manualMode, now) }))),
    filter
      ? prisma.tikTokPost.findMany({
          where: ttBucketWhere(filter, manualMode, now),
          orderBy: { scheduledAt: filter === "posted" || filter === "failed" ? "desc" : "asc" },
          take: 100,
        })
      : Promise.resolve([]),
  ]);
  const covers = coverRows.map((c) => ({ id: c.id, url: mediaUrl(c.id, c.mime) }));
  const flag = (k: string) => Number(settingOf(k) || 0);
  const cronSeen = flag(CRON_SEEN_KEY);
  const clockOn = cronSeen > 0 && now - cronSeen < 20 * 60_000;
  const inboxMode = flag(INBOX_MODE_KEY) > 0;
  const allIds = [...inboxPosts, ...upcoming, ...failed, ...history, ...filtered].flatMap((p) => p.photoIds);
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
  const countOf = (b: SocialBucket) => bucketCounts[BUCKETS.findIndex(([k]) => k === b)];

  const cronSecret = process.env.CRON_SECRET ?? "";
  const cronUrl = `https://www.k0bra.store/api/cron/tiktok?key=${encodeURIComponent(cronSecret)}`;
  const linked = configured && !!account && !!creator;
  const canSend = configured && !!account; // send to the TikTok inbox (errors show on the post)
  const lastTarget = settingOf("tt.pasteTarget");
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

  const postRow = (p: (typeof upcoming)[number]) => {
    const s =
      manualMode && p.status === "SCHEDULED"
        ? { label: "Por agendar", cls: "bg-[color:var(--warning-bg)] text-[color:var(--warning-fg)]" }
        : (STATUS[p.status] ?? { label: p.status, cls: "bg-cloud text-mute" });
    const thumb = p.kind === "photo" ? media.get(p.photoIds[0]) : undefined;
    const late = !manualMode && p.status === "SCHEDULED" && p.scheduledAt.getTime() < now - 10 * 60_000;
    const canBook = p.kind === "photo" && (p.status === "EXPORTED" || (manualMode && p.status === "SCHEDULED"));
    return (
      <li key={p.id} className="flex gap-3 py-3">
        {thumb ? (
          <PostPhotos
            urls={p.photoIds.map((id) => media.get(id)).filter((u): u is string => !!u)}
            className="h-20 w-15 rounded border border-line object-cover"
          />
        ) : (
          <div className="flex h-20 w-15 shrink-0 items-center justify-center rounded border border-line bg-cloud font-mono text-[10px] text-faint">
            {p.kind === "photo" ? "—" : "vídeo"}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[13px] font-semibold text-ink">{lisbon(p.status === "PUBLISHED" || p.status === "INBOX" ? (p.postedAt ?? p.scheduledAt) : p.scheduledAt)}</span>
            <span className={cn("rounded-full px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em]", s.cls)}>{s.label}</span>
            {p.status === "EXPORTED" && <span className="text-[12px] text-faint">descarregado ✓</span>}
            {justAdded(p, now) && ["SCHEDULED", "EXPORTED", "BOOKED", "UPLOADING", "PROCESSING"].includes(p.status) && (
              <span className="rounded-full bg-ink px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em] text-on-ink">Novo</span>
            )}
            {late && <span className="text-[12px] text-[color:var(--warning-fg)]">atrasado — liga o relógio</span>}
          </div>
          <p className="mt-0.5 text-[12px] text-faint">
            {p.kind === "photo" ? `Carrossel · ${p.photoIds.length || "—"} fotos` : "Vídeo"}
            {!manualMode && ` · ${PRIVACY_LABELS[p.privacyLevel] ?? p.privacyLevel}`}
          </p>
          <PostCaption caption={p.caption ?? ""} />
          {p.error && p.status !== "PUBLISHED" && (
            <p className="mt-1 break-words text-[12px] text-[color:var(--danger-fg)]">{p.error}</p>
          )}
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {((p.status === "SCHEDULED" && !manualMode) || p.status === "FAILED") && (
              <form action={postNowAction.bind(null, p.id)}>
                <button type="submit" className={btn}>
                  {p.status === "FAILED" ? "Tentar de novo" : "Publicar já"}
                </button>
              </form>
            )}
            {["SCHEDULED", "EXPORTED", "BOOKED", "FAILED"].includes(p.status) && <ChangeTime id={p.id} current={p.scheduledAt.toISOString()} />}
            {(p.status === "SCHEDULED" || p.status === "EXPORTED" || p.status === "INBOX") && ready_(p) && (
              <ReadyDownload post={ready_(p)!} markDone={manualMode && p.status !== "INBOX"} />
            )}
            {p.kind === "photo" && ["SCHEDULED", "EXPORTED", "BOOKED", "INBOX"].includes(p.status) && <CaptionChips texts={captionChips} />}
            {manualMode && canSend && p.kind === "photo" && (p.status === "SCHEDULED" || p.status === "EXPORTED") && (
              <SendToTikTok id={p.id} />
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
            {!["UPLOADING", "PROCESSING"].includes(p.status) && (
              <DeletePost action={deleteTikTokPostAction.bind(null, p.id)} className={cn(btn, "text-[color:var(--danger-fg)]")} />
            )}
            {p.status === "PUBLISHED" && p.postId && account && (
              <a href={`https://www.tiktok.com/@${creator?.username || "i"}/photo/${p.postId}`} target="_blank" rel="noreferrer" className={btn}>
                Ver no TikTok
              </a>
            )}
          </div>

        </div>
      </li>
    );
  };

  return (
    <>

      {error && (
        <p className="mb-5 rounded-lg border border-[color:var(--danger-border)] bg-[color:var(--danger-bg)] px-4 py-3 text-[13px] text-[color:var(--danger-fg)]">
          {ERRORS[error] ?? `Erro do TikTok: ${error}`}
        </p>
      )}
      {(connected || saved) && (
        <p className="mb-5 inline-flex rounded-full bg-[color:var(--success-bg)] px-3 py-1 font-mono text-[11px] uppercase tracking-[0.08em] text-[color:var(--success-fg)]">
          {connected ? "Conta do TikTok ligada ✓" : "Definições guardadas ✓"}
        </p>
      )}

      <div className="flex max-w-4xl flex-col gap-5">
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

        {/* 2 — The main action */}
        <Panel title="Novo carrossel">
          <p className="mb-3 text-[13px] text-mute">
            Próxima vaga: <strong className="text-ink">{lisbon(slot)}</strong>
          </p>
          <PasteBox
            ready={ready}
            prefs={importPrefs}
            studio={manualMode}
            canDraft={canSend}
            last={lastTarget === "drafts" || lastTarget === "schedule" ? lastTarget : undefined}
          />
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
        </Panel>

        {/* 3 — Queue */}
        <Panel
          title="Próximos posts"
          right={
            <form action={refreshQueueAction}>
              <button type="submit" className={btn}>
                Verificar agora
              </button>
            </form>
          }
        >
          <div className="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-[12px] text-mute">
            <span>
              {auto.hours.length} por dia · {hoursText}
            </span>
            <span>
              {end ? (
                <>
                  Fila cheia até: <strong className="text-ink">{lisbon(end)}</strong>
                </>
              ) : (
                "Fila vazia"
              )}
            </span>
            {!manualMode && (
              <span className={clockOn ? "text-[color:var(--success-fg)]" : "text-[color:var(--warning-fg)]"}>
                {clockOn ? "Relógio ligado ✓" : "⚠️ Relógio não configurado"}
              </span>
            )}
          </div>
          <nav className="mb-3 flex flex-wrap gap-1.5" aria-label="Filtro">
            {[[null, "Todos"] as const, ...BUCKETS]
              .filter(([b]) => !b || b !== "failed" || countOf(b) > 0)
              .map(([b, label]) => (
                <Link
                  key={label}
                  href={b ? `/admin/social?tab=tiktok&f=${b}` : "/admin/social?tab=tiktok"}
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
          {filter ? (
            filtered.length === 0 ? (
              <p className="py-8 text-center text-sm text-faint">Nenhum post &quot;{BUCKETS.find(([k]) => k === filter)![1].toLowerCase()}&quot;.</p>
            ) : (
              <>
                {filter === "todo" && downloadable.length > 0 && (
                  <div className="mb-3 flex flex-wrap items-center gap-3 text-[12px] text-faint">
                    <DownloadAll posts={downloadable} markDone={manualMode} />
                  </div>
                )}
                <ul className="divide-y divide-line">{filtered.map(postRow)}</ul>
                {filtered.length === 100 && <p className="pt-2 text-[12px] text-faint">Mostra os 100 primeiros.</p>}
              </>
            )
          ) : (
            <>
          {downloadable.length > 0 && (
            <div className="mb-3 flex flex-wrap items-center gap-3 text-[12px] text-faint">
              <DownloadAll posts={downloadable} markDone={manualMode} />
            </div>
          )}

          {inboxPosts.length > 0 && (
            <div className="mb-3 rounded-lg border border-[color:var(--warning-fg)]/40 px-3">
              <p className="pt-3 text-[12px] font-semibold text-[color:var(--warning-fg)]">
                À tua espera no TikTok ({inboxPosts.length}) — abre a app e carrega em Publicar
              </p>
              <ul className="divide-y divide-line">{inboxPosts.map(postRow)}</ul>
            </div>
          )}
          {failed.length > 0 && (
            <ul className="mb-2 divide-y divide-line rounded-lg border border-[color:var(--danger-border)] px-3">{failed.map(postRow)}</ul>
          )}
          {upcoming.length === 0 ? (
            <p className="py-8 text-center text-sm text-faint">Nada agendado. Cola um link acima.</p>
          ) : (
            <ul className="divide-y divide-line">{newestOnTop(upcoming, now).map(postRow)}</ul>
          )}

          {history.length > 0 && (
            <details className="mt-4 border-t border-line pt-3">
              <summary className="cursor-pointer text-[12px] text-mute underline">Anteriores ({history.length})</summary>
              <ul className="divide-y divide-line">{history.map(postRow)}</ul>
            </details>
          )}
            </>
          )}
        </Panel>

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

            <CaptionChipsEdit texts={captionChips} />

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
            <ScheduleForm creator={creator} access={blobMode} />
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
    </>
  );
}
