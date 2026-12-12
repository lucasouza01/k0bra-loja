/* eslint-disable @next/next/no-html-link-for-pages -- /api/youtube/connect is an OAuth redirect route, not a page */
import { prisma } from "@/lib/prisma";
import { mediaUrl } from "@/lib/tiktok-carousel";
import { getYtSettings, youtubeRedirectUri, youtubeStatus, YT_AUDIT_URL } from "@/lib/youtube-post";
import { cn } from "@/lib/cn";
import { Panel } from "../_components/ui";
import { CopyButton } from "../tiktok/CarouselTools";
import { sized } from "../tiktok/sized";
import { ytDisconnectAction, ytRunAction, ytSaveSettingsAction, ytSendAction, ytSkipAction } from "./actions";

const btn =
  "inline-flex h-8 items-center rounded-md border border-line px-3 font-mono text-[10px] uppercase tracking-[0.1em] text-ink transition-colors hover:bg-cloud";
const solid =
  "inline-flex h-10 items-center rounded-md bg-ink px-4 font-mono text-[11px] uppercase tracking-[0.1em] text-on-ink hover:bg-ink-2";

const warn = "bg-[color:var(--warning-bg)] text-[color:var(--warning-fg)]";
const good = "bg-[color:var(--success-bg)] text-[color:var(--success-fg)]";
const STATE: Record<string, { label: string; cls: string }> = {
  QUEUED: { label: "Por enviar", cls: warn },
  UPLOADING: { label: "A enviar", cls: warn },
  SCHEDULED: { label: "Agendado no YouTube", cls: "bg-[color:var(--accent-soft)] text-ink" },
  DONE: { label: "No YouTube ✓", cls: good },
  FAILED: { label: "Falhou", cls: "bg-[color:var(--danger-bg)] text-[color:var(--danger-fg)]" },
  SKIP: { label: "Não enviado", cls: "bg-cloud text-mute" },
  NONE: { label: "—", cls: "bg-cloud text-mute" },
};

const ERRORS: Record<string, string> = {
  config: "Faltam YOUTUBE_CLIENT_ID e YOUTUBE_CLIENT_SECRET na Vercel.",
  state: "O login expirou ou foi aberto noutro browser. Tenta outra vez.",
  token: "A Google não aceitou o login.",
  access_denied: "Login cancelado.",
};

function lisbon(d: Date): string {
  return d.toLocaleString("pt-PT", { timeZone: "Europe/Lisbon", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

/** Request time (server component; read once per request). */
function requestTime(): number {
  return Date.now();
}

/** Admin → Redes sociais → YouTube: every Reel also goes out as a YouTube Short. */
export async function YouTubeTab({ searchParams: sp }: { searchParams: Record<string, string | undefined> }) {
  const st = await youtubeStatus();
  const error = sp.error ? (ERRORS[sp.error] ?? `Erro: ${sp.error}`) : null;
  const notice = error ? (
    <p className="rounded-xl border border-line bg-[color:var(--danger-bg)] px-4 py-3 text-[14px] text-[color:var(--danger-fg)]">{error}</p>
  ) : sp.connected ? (
    <p className="rounded-xl border border-line bg-[color:var(--success-bg)] px-4 py-3 text-[14px] text-[color:var(--success-fg)]">YouTube ligado ✓</p>
  ) : null;

  if (!st.configured) {
    const steps = [
      <>Abre <a className="underline" href="https://console.cloud.google.com/projectcreate" target="_blank" rel="noreferrer">Google Cloud</a> e cria um projeto (&quot;K0bra&quot;).</>,
      <>Ativa a <a className="underline" href="https://console.cloud.google.com/apis/library/youtube.googleapis.com" target="_blank" rel="noreferrer">YouTube Data API v3</a>.</>,
      <><a className="underline" href="https://console.cloud.google.com/auth/branding" target="_blank" rel="noreferrer">Ecrã de consentimento</a>: Externo → depois &quot;Publicar app&quot; (Em produção).</>,
      <>
        <a className="underline" href="https://console.cloud.google.com/auth/clients/create" target="_blank" rel="noreferrer">Criar cliente OAuth</a>: Aplicação Web. Aplicação Web, URI de redirecionamento:quot;Origens JavaScriptAplicação Web, URI de redirecionamento:quot;: deixa vazio. Aplicação Web, URI de redirecionamento:quot;URIs de redirecionamento autorizadosAplicação Web, URI de redirecionamento:quot;:
        <code className="mt-1 block break-all rounded bg-cloud px-2 py-1 text-[12px]">{youtubeRedirectUri()}</code>
      </>,
      <>Na Vercel → Settings → Environment Variables: <code>YOUTUBE_CLIENT_ID</code> e <code>YOUTUBE_CLIENT_SECRET</code> → Redeploy.</>,
    ];
    return (
      <div className="flex flex-col gap-4">
        {notice}
        <Panel title="Ligar o YouTube" right={<CopyButton value={youtubeRedirectUri()} label="Copiar URI" />}>
          <ol className="flex list-decimal flex-col gap-3 pl-5 text-[14px] text-ink">
            {steps.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ol>
        </Panel>
      </div>
    );
  }

  if (!st.connected) {
    return (
      <div className="flex flex-col gap-4">
        {notice}
        <Panel title="YouTube">
          <a href="/api/youtube/connect" className={solid}>
            Ligar o YouTube
          </a>
        </Panel>
      </div>
    );
  }

  const now = requestTime();
  const [s, reels] = await Promise.all([
    getYtSettings(),
    prisma.instagramPost.findMany({
      where: { kind: "reel", status: { not: "CANCELLED" }, scheduledAt: { gte: new Date(now - 14 * 86400_000) } },
      orderBy: { scheduledAt: "desc" },
      take: 60,
    }),
  ]);
  const stateOf = (p: (typeof reels)[number]) =>
    p.ytStatus === "DONE" && p.scheduledAt.getTime() > now ? "SCHEDULED" : (p.ytStatus ?? "NONE");
  const queued = reels.filter((p) => p.ytStatus === "QUEUED").length;

  return (
    <div className="flex flex-col gap-4">
      {notice}
      <Panel
        title="YouTube Shorts"
        right={
          <form action={ytDisconnectAction}>
            <button className={btn}>Desligar</button>
          </form>
        }
      >
        <div className="flex flex-col gap-2 text-[14px]">
          <p>
            Canal: <strong className="text-ink">{st.channelTitle ?? "ligado"}</strong>
            {st.channelId && (
              <a className="ml-2 text-mute underline" href={`https://studio.youtube.com/channel/${st.channelId}/videos/short`} target="_blank" rel="noreferrer">
                Studio
              </a>
            )}
          </p>
          <p className="text-mute">
            {s.auto ? "Automático ✓ — cada Reel vai como Short à mesma hora." : "Automático desligado."}
          </p>
          <p className="text-mute">
            Privados até a Google aprovar ·{" "}
            <a className="underline" href={YT_AUDIT_URL} target="_blank" rel="noreferrer">
              Pedir aprovação
            </a>
          </p>
        </div>
      </Panel>

      <Panel
        title="Reels → Shorts"
        right={
          queued > 0 ? (
            <form action={ytRunAction}>
              <button className={btn}>Enviar agora ({queued})</button>
            </form>
          ) : undefined
        }
      >
        {reels.length === 0 ? (
          <p className="text-[14px] text-mute">Sem Reels.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line">
            {reels.map((p) => {
              const k = stateOf(p);
              const badge = STATE[k] ?? STATE.NONE;
              const thumb = p.coverMediaId ? sized(mediaUrl(p.coverMediaId), 160) : null;
              const canSend = !!p.videoUrl && (k === "NONE" || k === "SKIP" || k === "FAILED");
              return (
                <li key={p.id} className="flex flex-wrap items-center gap-3 py-3">
                  {thumb ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={thumb} alt="" className="h-16 w-9 shrink-0 rounded bg-cloud object-cover" />
                  ) : (
                    <div className="h-16 w-9 shrink-0 rounded bg-cloud" />
                  )}
                  <div className="min-w-0 flex-1 break-words">
                    <p className="text-[14px] font-medium text-ink">{lisbon(p.scheduledAt)}</p>
                    <span className={cn("mt-1 inline-block rounded px-2 py-0.5 text-[11px]", badge.cls)}>{badge.label}</span>
                    {k === "FAILED" && p.ytError && <p className="mt-1 text-[12px] text-[color:var(--danger-fg)]">{p.ytError}</p>}
                    {k !== "FAILED" && p.ytError && k === "QUEUED" && <p className="mt-1 text-[12px] text-mute">{p.ytError}</p>}
                  </div>
                  <div className="flex w-full flex-wrap gap-2 sm:w-auto sm:justify-end">
                    {p.ytVideoId && (
                      <a className={btn} href={`https://youtube.com/shorts/${p.ytVideoId}`} target="_blank" rel="noreferrer">
                        Ver
                      </a>
                    )}
                    {canSend && (
                      <form action={ytSendAction}>
                        <input type="hidden" name="id" value={p.id} />
                        <button className={btn}>{k === "FAILED" ? "Tentar de novo" : "Enviar"}</button>
                      </form>
                    )}
                    {(k === "QUEUED" || k === "NONE" || k === "FAILED") && (
                      <form action={ytSkipAction}>
                        <input type="hidden" name="id" value={p.id} />
                        <button className={btn}>Não enviar</button>
                      </form>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>

      <Panel title="Definições">
        <form action={ytSaveSettingsAction} className="flex flex-col gap-3 text-[14px]">
          <label className="flex items-center gap-2">
            <input type="checkbox" name="auto" defaultChecked={s.auto} /> Enviar cada Reel automaticamente
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[12px] text-mute">Título</span>
            <input name="title" defaultValue={s.title} maxLength={100} className="h-10 rounded-md border border-line bg-card px-3" />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[12px] text-mute">Descrição</span>
            <textarea name="description" defaultValue={s.description} rows={4} className="rounded-md border border-line bg-card px-3 py-2" />
          </label>
          <button className={cn(solid, "w-fit")}>Guardar</button>
        </form>
      </Panel>
    </div>
  );
}
