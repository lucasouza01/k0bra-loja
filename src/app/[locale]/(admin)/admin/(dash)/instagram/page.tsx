/* eslint-disable @next/next/no-html-link-for-pages -- /api/instagram/connect is an OAuth redirect route, not a page */
import type { ReactNode } from "react";
import { moduleBySlug } from "@/lib/admin-nav";
import { prisma } from "@/lib/prisma";
import { ensureSchema } from "@/lib/db-bootstrap";
import { CRON_SEEN_KEY } from "@/lib/tiktok-post";
import { importBundledCovers, mediaUrl } from "@/lib/tiktok-carousel";
import {
  getIgSettings,
  getInstagramAccount,
  instagramConfigured,
  instagramRedirectUri,
  nextIgSlot,
} from "@/lib/instagram-post";
import { cn } from "@/lib/cn";
import { PageHeader, Panel } from "../_components/ui";
import { CopyButton } from "../tiktok/CarouselTools";
import { IgPasteBox } from "./IgPasteBox";
import { AppKit, CoverEditor, NewPost } from "./ReelTools";
import {
  setCaptionAction,
  setModeAction,
  igCancelAction,
  igDisconnectAction,
  igPublishNowAction,
  igRemoveAction,
  igSaveSettingsAction,
} from "./actions";

export const dynamic = "force-dynamic";
// "Publicar já" / a TikTok video link wait for Instagram / TikTok (≈20–90 s).
export const maxDuration = 120;
export const metadata = { title: "Admin — Instagram" };

const STATUS: Record<string, { label: string; cls: string }> = {
  SCHEDULED: { label: "Agendado", cls: "bg-[color:var(--accent-soft)] text-ink" },
  PUBLISHING: { label: "A publicar", cls: "bg-[color:var(--warning-bg)] text-[color:var(--warning-fg)]" },
  PROCESSING: { label: "O Instagram está a processar", cls: "bg-[color:var(--warning-bg)] text-[color:var(--warning-fg)]" },
  PUBLISHED: { label: "Publicado", cls: "bg-[color:var(--success-bg)] text-[color:var(--success-fg)]" },
  FAILED: { label: "Falhou", cls: "bg-[color:var(--danger-bg)] text-[color:var(--danger-fg)]" },
  CANCELLED: { label: "Cancelado", cls: "bg-cloud text-mute" },
  APP: { label: "Para a app", cls: "bg-[color:var(--warning-bg)] text-[color:var(--warning-fg)]" },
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
        {!done && children && <div className="mt-1.5 space-y-1.5 text-[13px] leading-relaxed text-mute">{children}</div>}
      </div>
    </li>
  );
}

function Fold({ title, open, children }: { title: string; open?: boolean; children: ReactNode }) {
  return (
    <details open={open} className="group rounded-2xl border border-line bg-card admin-shadow">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 text-sm font-semibold text-ink">
        {title}
        <span className="font-mono text-[11px] text-faint transition-transform group-open:rotate-90">›</span>
      </summary>
      <div className="border-t border-line px-5 py-5">{children}</div>
    </details>
  );
}

type Post = Awaited<ReturnType<typeof prisma.instagramPost.findMany>>[number];

export default async function InstagramPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; detail?: string; connected?: string }>;
}) {
  const { error, detail, connected } = await searchParams;
  const mod = moduleBySlug("instagram")!;
  const configured = instagramConfigured();
  await ensureSchema();
  await importBundledCovers();
  const now = requestTime();

  const [account, settings, coverCount, cronRow, upcoming, failed, history] = await Promise.all([
    getInstagramAccount(),
    getIgSettings(),
    prisma.tikTokMedia.count({ where: { kind: "cover" } }),
    prisma.setting.findUnique({ where: { key: CRON_SEEN_KEY } }),
    prisma.instagramPost.findMany({
      where: {
        OR: [
          { status: { in: ["SCHEDULED", "PUBLISHING", "PROCESSING"] } },
          { status: "APP", scheduledAt: { gte: new Date(now - 2 * 3_600_000) } },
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
          { status: "APP", scheduledAt: { lt: new Date(now - 2 * 3_600_000) } },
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
  const ready = configured && !!account;
  const carouselReady = ready && coverCount > 0;
  const allDone = ready && clockOn;
  const hours = (hs: number[]) => hs.map((h) => `${h}h`).join(" · ");
  const last = upcoming.at(-1);

  const row = (p: Post) => {
    const s = STATUS[p.status] ?? { label: p.status, cls: "bg-cloud text-mute" };
    const reel = p.kind === "reel";
    const thumb = reel ? (p.coverMediaId ? mediaUrl(p.coverMediaId) : null) : p.photoIds[0] ? mediaUrl(p.photoIds[0]) : null;
    const editable = ["SCHEDULED", "FAILED", "APP"].includes(p.status);
    return (
      <li key={p.id} className="flex flex-col gap-3 border-b border-line py-4 last:border-0 sm:flex-row sm:items-start">
        {thumb ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img src={thumb} alt="" className="h-24 w-[77px] shrink-0 rounded-md bg-cloud object-cover" loading="lazy" />
        ) : reel && p.videoUrl ? (
          <video
            src={`${p.videoUrl}#t=${(p.thumbOffsetMs ?? 0) / 1000 || 0.1}`}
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
            {!reel && `${p.photoIds.length || "—"} fotos`}
          </p>
          {p.status === "APP" && (
            <p className="mt-1 text-[12px] text-ink">Agenda-o na app do Instagram para {lisbon(p.scheduledAt)} (com a música que quiseres).</p>
          )}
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
              <AppKit videoUrl={p.videoUrl} coverUrl={p.coverMediaId ? mediaUrl(p.coverMediaId) : null} caption={p.caption} />
            )}
            {reel && (p.status === "SCHEDULED" || p.status === "FAILED") && (
              <form action={setModeAction.bind(null, p.id, "app")}>
                <button type="submit" className={btn}>
                  Passar para a app
                </button>
              </form>
            )}
            {p.status === "APP" && (
              <form action={setModeAction.bind(null, p.id, "auto")}>
                <button type="submit" className={btn}>
                  Publicar sozinho
                </button>
              </form>
            )}
            {editable && (
              <form action={igCancelAction.bind(null, p.id)}>
                <button type="submit" className={btn}>
                  Cancelar
                </button>
              </form>
            )}
            {(p.status === "PUBLISHED" || p.status === "CANCELLED" || p.status === "FAILED") && (
              <form action={igRemoveAction.bind(null, p.id)}>
                <button type="submit" className={btn}>
                  Remover
                </button>
              </form>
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
              <CoverEditor postId={p.id} videoUrl={p.videoUrl} offsetMs={p.thumbOffsetMs} />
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
          {!reel && p.photoIds.length > 1 && (
            <details className="mt-2">
              <summary className="cursor-pointer text-[12px] text-mute">Ver fotos</summary>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {p.photoIds.map((id) => (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img key={id} src={mediaUrl(id)} alt="" className="h-20 w-16 rounded bg-cloud object-cover" loading="lazy" />
                ))}
              </div>
            </details>
          )}
        </div>
      </li>
    );
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader module={mod} />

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

      {!allDone && (
        <Panel title="Preparar (só uma vez)">
          <ol className="flex flex-col gap-4">
            <Step n={1} done={!!account} title="Conta do Instagram profissional">
              <p>
                No telemóvel: Instagram → o teu perfil → ☰ → <span className="text-ink">Definições e privacidade</span> →{" "}
                <span className="text-ink">Tipo de conta e ferramentas</span> → <span className="text-ink">Mudar para conta profissional</span>{" "}
                (Empresa ou Criador de conteúdo). É grátis.
              </p>
            </Step>
            <Step n={2} done={configured} title="App no Meta + chaves na Vercel">
              <p>
                1. Em <span className="text-ink">developers.facebook.com</span> → My Apps → <span className="text-ink">Create app</span> →
                caso de uso <span className="text-ink">“Manage messaging &amp; content on Instagram”</span>.
              </p>
              <p>
                2. Na app: <span className="text-ink">Instagram → API setup with Instagram login</span> → em “Set up Instagram business
                login”, cola este Redirect URI: <code className="break-all rounded bg-cloud px-1 text-ink">{instagramRedirectUri()}</code>{" "}
                <CopyButton value={instagramRedirectUri()} label="Copiar" />
              </p>
              <p>
                3. Em <span className="text-ink">App roles → Roles → Add people → Instagram Tester</span>, adiciona a conta da loja e aceita
                o convite no Instagram (Definições → Apps e sites → Convites de teste).
              </p>
              <p>
                4. Copia o <span className="text-ink">Instagram app ID</span> e o <span className="text-ink">Instagram app secret</span>{" "}
                (dessa mesma página) para a Vercel → Settings → Environment Variables, com os nomes{" "}
                <code className="rounded bg-cloud px-1 text-ink">INSTAGRAM_APP_ID</code> e{" "}
                <code className="rounded bg-cloud px-1 text-ink">INSTAGRAM_APP_SECRET</code>. Depois Redeploy. O secret nunca o
                mandes no chat.
              </p>
            </Step>
            <Step n={3} done={!!account} title="Ligar a conta">
              {configured ? (
                <a href="/api/instagram/connect" className={solid}>
                  Ligar conta do Instagram
                </a>
              ) : (
                <p>Primeiro o passo 2.</p>
              )}
            </Step>
            <Step n={4} done={coverCount > 0} title="Capas (só para carrosséis)">
              <p>São as mesmas capas do TikTok (aba TikTok → Definições → Capas). Aqui são cortadas para 4:5. Os Reels não precisam.</p>
            </Step>
            <Step n={5} done={clockOn} title="Relógio">
              <p>
                É o mesmo relógio do TikTok (cron-job.org). Se lá diz “Relógio ligado ✓”, aqui também fica. Sem ele, os posts só saem
                quando alguém abre a loja ou o admin.
              </p>
            </Step>
          </ol>
        </Panel>
      )}

      <Panel title="Novo post">
        <div className="flex flex-col gap-3">
          <NewPost
            ready={ready}
            carousel={
              <div className="flex flex-col gap-3">
                <p className="text-[13px] text-mute">
                  Cola o link de um carrossel do TikTok: <span className="text-ink">capa + até 9 fotos baralhadas</span>, cortadas para 4:5,
                  com a legenda dos carrosséis. Horários: {hours(settings.carouselHours)}.
                </p>
                <IgPasteBox ready={carouselReady} />
                {carouselReady && <p className="text-[12px] text-faint">Próximo horário livre: {lisbon(carouselSlot)}</p>}
                {ready && !carouselReady && <p className="text-[12px] text-faint">Faltam as capas (passo 4).</p>}
              </div>
            }
          />
          {ready ? (
            <p className="text-[12px] text-faint">
              Reels: {hours(settings.reelHours)} · próximo horário livre {lisbon(reelSlot)} (hora de Lisboa).
            </p>
          ) : (
            <p className="text-[12px] text-faint">Fica disponível quando a conta estiver ligada (passos acima).</p>
          )}
        </div>
      </Panel>

      <Panel title="Próximos posts">
        <p className="mb-2 text-[13px] text-mute">
          {upcoming.length
            ? `${upcoming.length} na fila · cheia até ${lisbon(last!.scheduledAt)}`
            : "Nada na fila. Junta um vídeo ou um carrossel acima."}
          {account && ` · Conta @${account.username}`}
        </p>
        {failed.length > 0 && <ul className="mb-4 rounded-md border border-[color:var(--danger-bg)] px-3">{failed.map(row)}</ul>}
        {upcoming.length > 0 && <ul>{upcoming.map(row)}</ul>}
        {history.length > 0 && (
          <details className="mt-4">
            <summary className="cursor-pointer text-[13px] text-mute">Publicados / cancelados recentes</summary>
            <ul className="mt-2">{history.map(row)}</ul>
          </details>
        )}
      </Panel>

      <Fold title="Definições">
        <form action={igSaveSettingsAction} className="flex flex-col gap-4">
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
              Horas dos Reels (Lisboa)
              <input name="reelHours" defaultValue={settings.reelHours.join(", ")} className="h-10 max-w-xs rounded-md border border-line bg-paper px-3 text-[14px] text-ink focus:border-[var(--accent)] focus:outline-none" />
            </label>
            <label className="flex flex-col gap-1.5 text-[13px] text-mute">
              Horas dos carrosséis (Lisboa)
              <input name="carouselHours" defaultValue={settings.carouselHours.join(", ")} className="h-10 max-w-xs rounded-md border border-line bg-paper px-3 text-[14px] text-ink focus:border-[var(--accent)] focus:outline-none" />
            </label>
          </div>
          <label className="flex flex-col gap-1.5 text-[13px] text-mute">
            @ da tua conta TikTok (só links de vídeos desta conta são aceites)
            <input name="tiktokHandle" defaultValue={settings.tiktokHandle ? `@${settings.tiktokHandle}` : ""} placeholder="@aconta" className="h-10 max-w-xs rounded-md border border-line bg-paper px-3 text-[14px] text-ink focus:border-[var(--accent)] focus:outline-none" />
          </label>
          <div>
            <button type="submit" className={solid}>
              Guardar
            </button>
          </div>
        </form>
        <p className="mt-4 text-[12px] text-faint">
          As legendas novas valem para os posts que juntares a seguir (os que já estão na fila mudam-se em “Mudar legenda”). Música
          não dá para pôr pela API do Instagram — para isso usa “Preparar para a app”.
        </p>
        {account && (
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
    </div>
  );
}
