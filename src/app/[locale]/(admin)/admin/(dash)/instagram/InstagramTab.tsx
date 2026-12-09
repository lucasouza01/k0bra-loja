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
} from "@/lib/instagram-post";
import { cn } from "@/lib/cn";
import { Panel } from "../_components/ui";
import { IgPasteBox } from "./IgPasteBox";
import { SetupWizard } from "./SetupWizard";
import { getSettings } from "@/lib/settings";
import { AppKit, CoverEditor, NewPost } from "./ReelTools";
import { ReadyDownload } from "../tiktok/CarouselTools";
import { blobAccess, blobViewUrl } from "@/lib/blob-access";
import {
  setCaptionAction,
  setModeAction,
  igBookedAction,
  igCancelAction,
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

/** The Instagram part of Admin → Redes sociais (?tab=instagram). */
export async function InstagramTab({
  searchParams,
}: {
  searchParams: { error?: string; detail?: string; connected?: string };
}) {
  const { error, detail, connected } = searchParams;
  const configured = instagramConfigured();
  await ensureSchema();
  await importBundledCovers();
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
  const hours = (hs: number[]) => hs.map((h) => `${h}h`).join(" · ");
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
            {!reel && `${p.photoIds.length || "—"} fotos`}
          </p>
          {p.status === "APP" && (
            <p className="mt-1 text-[12px] text-ink">
              Agenda-o para {lisbon(p.scheduledAt)} (Business Suite ou app do Instagram) e depois carrega em ✓ Marcar como agendado.
              Descarrega antes de {lisbon(new Date(p.scheduledAt.getTime() + 2 * 86400_000))} — depois os ficheiros são apagados.
            </p>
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
              <AppKit videoUrl={blobViewUrl(p.videoUrl)} coverUrl={p.coverMediaId ? mediaUrl(p.coverMediaId) : null} caption={p.caption} />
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
          <section className="rounded-2xl border border-line bg-card p-5 admin-shadow">
            <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-faint">Como funciona agora</p>
            <h2 className="mt-2 text-[18px] font-semibold text-ink">Tu preparas aqui e publicas na app do Instagram</h2>
            <ol className="mt-3 flex list-decimal flex-col gap-2 pl-5 text-[14px] leading-relaxed text-mute marker:text-faint">
              <li>
                Junta vídeos ou carrosséis em <strong className="text-ink">Novo post</strong>. Cada um fica com o seu horário, capa, fotos
                baralhadas e legenda já feitas.
              </li>
              <li>
                Em cada post carrega em <strong className="text-ink">Descarregar</strong> — a legenda fica copiada.
              </li>
              <li>
                Na <strong className="text-ink">app do Instagram</strong>: + → Reel ou Publicação, põe os ficheiros pela ordem (01 = capa),
                cola a legenda e publica (ou agenda em Opções avançadas) à hora indicada.
              </li>
            </ol>
            <p className="mt-3 text-[12px] text-faint">
              Os ficheiros ficam aqui até 2 dias depois do horário de cada post. Se um dia ligares a Meta (abaixo), a loja passa a publicar
              sozinha.
            </p>
          </section>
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
                <p className="text-[13px] text-mute">
                  Cola o link de um carrossel do TikTok: <span className="text-ink">capa + até 9 fotos</span> (escolhes abaixo se baralha e se tira a 1.ª), cortadas para 4:5,
                  com a legenda dos carrosséis. Horários: {hours(settings.carouselHours)}.
                </p>
                <IgPasteBox ready={carouselReady} prefs={importPrefs} />
                {carouselReady && <p className="text-[12px] text-faint">Próximo horário livre: {lisbon(carouselSlot)}</p>}
                {!carouselReady && (
                  <p className="text-[12px] text-faint">Faltam as capas — adiciona-as na aba TikTok → Definições → Capas.</p>
                )}
              </div>
            }
          />
          <p className="text-[12px] text-faint">
            Reels: {hours(settings.reelHours)} · próximo horário livre {lisbon(reelSlot)} (hora de Lisboa).
            {!canAuto && " Ficam prontos para publicares na app do Instagram."}
          </p>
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
                  <span className="text-ink">Eu publico na app do Instagram</span> — a loja prepara (capa, fotos, legenda, hora) e tu
                  descarregas e publicas lá.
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
        <p className="mt-4 text-[12px] text-faint">
          As legendas novas valem para os posts que juntares a seguir (os que já estão na fila mudam-se em “Mudar legenda”). Música
          não dá para pôr pela API do Instagram — para isso usa “Preparar para a app”.
        </p>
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
    </div>
  );
}
