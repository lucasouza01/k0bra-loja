/* eslint-disable @next/next/no-html-link-for-pages -- /api/instagram/connect is an OAuth redirect route, not a page */
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { CopyButton } from "../tiktok/CarouselTools";
import { igSetupBackAction, igSetupDoneAction } from "./actions";

/**
 * "Preparar" for the Instagram tab: ONE step at a time, one action per line,
 * and a "Feito → próximo passo" button. Steps 1–4 happen outside the store
 * (Instagram app, Meta developer site) so the owner ticks them; 5–7 are
 * detected (keys in Vercel, account connected, clock seen).
 */

export const MANUAL_STEPS = ["pro", "app", "redirect", "tester"] as const;

const solid =
  "inline-flex h-11 items-center rounded-md bg-ink px-5 font-mono text-[11px] uppercase tracking-[0.1em] text-on-ink hover:bg-ink-2";
const ghost = "text-[12px] text-mute underline underline-offset-2 hover:text-ink";

function Ink({ children }: { children: ReactNode }) {
  return <strong className="font-semibold text-ink">{children}</strong>;
}

function Lines({ children }: { children: ReactNode }) {
  return <ol className="flex list-decimal flex-col gap-2 pl-5 text-[14px] leading-relaxed text-mute marker:text-faint">{children}</ol>;
}

export function SetupWizard({
  done,
  configured,
  connected,
  clockOn,
  redirectUri,
}: {
  done: string[];
  configured: boolean;
  connected: boolean;
  clockOn: boolean;
  redirectUri: string;
}) {
  // Detected steps imply the manual ones before them.
  const manualDone = (k: string) => configured || connected || done.includes(k);
  const steps: { key: string; title: string; ok: boolean; manual: boolean }[] = [
    { key: "pro", title: "Conta profissional no Instagram", ok: manualDone("pro"), manual: true },
    { key: "app", title: "Criar a app no Meta", ok: manualDone("app"), manual: true },
    { key: "redirect", title: "Colar o endereço de retorno", ok: manualDone("redirect"), manual: true },
    { key: "tester", title: "Autorizar a conta da loja", ok: manualDone("tester"), manual: true },
    { key: "keys", title: "Pôr as 2 chaves na Vercel", ok: configured || connected, manual: false },
    { key: "connect", title: "Ligar a conta", ok: connected, manual: false },
    { key: "clock", title: "Relógio", ok: clockOn, manual: false },
  ];
  const current = steps.findIndex((s) => !s.ok);
  if (current === -1) return null;
  const step = steps[current];
  const prevManual = [...steps.slice(0, current)].reverse().find((s) => s.manual && done.includes(s.key));

  const body: Record<string, ReactNode> = {
    pro: (
      <Lines>
        <li>No telemóvel, abre o <Ink>Instagram</Ink> com a conta da loja.</li>
        <li>Vai ao teu <Ink>perfil</Ink> (a tua foto, em baixo à direita).</li>
        <li>Toca nas <Ink>3 riscas ☰</Ink> (em cima à direita).</li>
        <li>
          Toca em <Ink>Tipo de conta e ferramentas</Ink> (se não aparecer, está dentro de <Ink>Definições e privacidade</Ink>).
        </li>
        <li>
          Toca em <Ink>Mudar para conta profissional</Ink> → escolhe <Ink>Empresa</Ink> → segue até ao fim.
        </li>
        <li className="list-none text-[13px] text-faint">
          Se aparecer “Mudar para conta pessoal”, já é profissional — carrega em Feito.
        </li>
      </Lines>
    ),
    app: (
      <Lines>
        <li>
          No <Ink>computador</Ink>, abre <Ink>developers.facebook.com</Ink> e entra com o teu Facebook.
        </li>
        <li>
          Em cima, carrega em <Ink>My Apps</Ink> → botão <Ink>Create App</Ink>.
        </li>
        <li>
          Nome da app: <Ink>K0bra</Ink> · o teu email → <Ink>Next</Ink>.
        </li>
        <li>
          Na lista, escolhe <Ink>Manage messaging &amp; content on Instagram</Ink> → <Ink>Next</Ink>.
        </li>
        <li>
          Se perguntar por “business portfolio”: <Ink>I don’t want to connect a business portfolio yet</Ink> → <Ink>Next</Ink>.
        </li>
        <li>
          Carrega em <Ink>Create app</Ink> (pede a password do Facebook).
        </li>
        <li className="list-none text-[13px] text-faint">Se o site estiver em português, os nomes são parecidos.</li>
      </Lines>
    ),
    redirect: (
      <Lines>
        <li>
          Dentro da app, no menu da esquerda: <Ink>Use cases</Ink> → no cartão do Instagram, <Ink>Customize</Ink>.
        </li>
        <li>
          Abre <Ink>API setup with Instagram login</Ink>.
        </li>
        <li>
          Desce até <Ink>Set up Instagram business login</Ink> → <Ink>Business login settings</Ink>.
        </li>
        <li>
          Em <Ink>OAuth redirect URIs</Ink>, cola este endereço: <CopyButton value={redirectUri} label="Copiar endereço" />
        </li>
        <li>
          Carrega em <Ink>Save</Ink>.
        </li>
      </Lines>
    ),
    tester: (
      <Lines>
        <li>
          Ainda na app, no menu da esquerda: <Ink>App roles</Ink> → <Ink>Roles</Ink>.
        </li>
        <li>
          <Ink>Add People</Ink> → escolhe <Ink>Instagram Tester</Ink> → escreve o @ da loja → <Ink>Add</Ink>.
        </li>
        <li>
          Agora aceita o convite: abre <Ink>instagram.com</Ink> no computador (com a conta da loja) → <Ink>Definições</Ink> →{" "}
          <Ink>Apps e sites</Ink> → <Ink>Convites de teste</Ink> → <Ink>Aceitar</Ink>.
        </li>
      </Lines>
    ),
    keys: (
      <Lines>
        <li>
          No Meta, volta a <Ink>API setup with Instagram login</Ink>. No topo estão o <Ink>Instagram app ID</Ink> e o{" "}
          <Ink>Instagram app secret</Ink> (carrega em <Ink>Show</Ink>).
        </li>
        <li>
          Noutra aba: <Ink>vercel.com</Ink> → o projeto da loja → <Ink>Settings</Ink> → <Ink>Environment Variables</Ink>.
        </li>
        <li>
          Adiciona: Key <code className="rounded bg-cloud px-1 text-ink">INSTAGRAM_APP_ID</code> · Value = o app ID →{" "}
          <Ink>Save</Ink>.
        </li>
        <li>
          Adiciona: Key <code className="rounded bg-cloud px-1 text-ink">INSTAGRAM_APP_SECRET</code> · Value = o app secret →{" "}
          <Ink>Save</Ink>. (O secret nunca o mandes no chat.)
        </li>
        <li>
          <Ink>Deployments</Ink> → nos <Ink>⋯</Ink> do primeiro da lista → <Ink>Redeploy</Ink>.
        </li>
        <li className="list-none text-[13px] text-faint">
          Espera 2 minutos e recarrega esta página — este passo fica ✓ sozinho.
        </li>
      </Lines>
    ),
    connect: (
      <div className="flex flex-col gap-3 text-[14px] text-mute">
        <p>Carrega no botão, entra com a conta da loja e aceita.</p>
        <div>
          <a href="/api/instagram/connect" className={solid}>
            Ligar conta do Instagram
          </a>
        </div>
      </div>
    ),
    clock: (
      <p className="text-[14px] leading-relaxed text-mute">
        É o mesmo relógio da aba TikTok. Quando lá disser <Ink>Relógio ligado ✓</Ink>, este passo fica feito. Sem ele, os posts só saem
        quando alguém abre a loja ou o admin — já podes usar tudo abaixo.
      </p>
    ),
  };

  return (
    <section className="rounded-2xl border border-line bg-card p-5 admin-shadow">
      <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-faint">
        Preparar · passo {current + 1} de {steps.length}
      </p>
      <ol className="mt-3 flex flex-wrap gap-1.5" aria-label="Passos">
        {steps.map((s, i) => (
          <li
            key={s.key}
            title={s.title}
            className={cn(
              "flex h-7 min-w-7 items-center justify-center rounded-full px-2 font-mono text-[11px]",
              s.ok
                ? "bg-[color:var(--success-bg)] text-[color:var(--success-fg)]"
                : i === current
                  ? "bg-ink text-on-ink"
                  : "bg-cloud text-faint",
            )}
          >
            {s.ok ? "✓" : i + 1}
          </li>
        ))}
      </ol>
      <h2 className="mt-4 text-[18px] font-semibold text-ink">{step.title}</h2>
      <div className="mt-3">{body[step.key]}</div>
      <div className="mt-5 flex flex-wrap items-center gap-4">
        {step.manual && (
          <form action={igSetupDoneAction.bind(null, step.key)}>
            <button type="submit" className={solid}>
              Feito → próximo passo
            </button>
          </form>
        )}
        {prevManual && (
          <form action={igSetupBackAction.bind(null, prevManual.key)}>
            <button type="submit" className={ghost}>
              ← voltar ao passo anterior
            </button>
          </form>
        )}
      </div>
    </section>
  );
}
