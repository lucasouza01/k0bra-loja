import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { igSetupBackAction, igSetupDoneAction } from "./actions";

/**
 * "Preparar" for the Instagram tab (Meta's "unified login" setup): ONE step at
 * a time, one action per line, and a "Feito → próximo passo" button. Steps
 * 1–4 happen outside the store (Instagram app, Meta developer site) so the
 * owner ticks them; 5–7 are detected (token in Vercel, account found, clock).
 */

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
  tokenSet,
  account,
  error,
  clockOn,
}: {
  done: string[];
  tokenSet: boolean;
  account: string | null;
  error: string | null;
  clockOn: boolean;
}) {
  const connected = account !== null;
  // Detected steps imply the manual ones before them.
  const manualDone = (k: string) => tokenSet || connected || done.includes(k);
  const steps: { key: string; title: string; ok: boolean; manual: boolean }[] = [
    { key: "pro", title: "Conta profissional no Instagram", ok: manualDone("pro"), manual: true },
    { key: "app", title: "Criar a app no Meta", ok: manualDone("app"), manual: true },
    { key: "portfolio", title: "Ligar um portfólio empresarial", ok: manualDone("portfolio"), manual: true },
    { key: "config", title: "Gerar a chave (token)", ok: manualDone("config"), manual: true },
    { key: "vercel", title: "Pôr a chave na Vercel", ok: tokenSet || connected, manual: false },
    { key: "check", title: "Confirmar a conta", ok: connected, manual: false },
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
          <Ink>Meus apps</Ink> → <Ink>Criar app</Ink> → nome <Ink>K0bra Loja</Ink> → o teu email → <Ink>Avançar</Ink>.
        </li>
        <li>
          Caso de uso: <Ink>Gerenciar mensagens e conteúdo no Instagram</Ink> → <Ink>Avançar</Ink> → até ao fim → <Ink>Criar app</Ink>.
        </li>
        <li className="list-none text-[13px] text-faint">Se já tens a app criada, carrega em Feito.</li>
      </Lines>
    ),
    portfolio: (
      <Lines>
        <li>
          Na app: menu da esquerda <Ink>Casos de uso</Ink> → no cartão do Instagram, <Ink>Personalizar</Ink>.
        </li>
        <li>
          Na coluna da esquerda, carrega na <Ink>primeira</Ink> “Configuração da API com…” — a de <Ink>login unificado</Ink> (passa o rato
          por cima para ver o nome).
        </li>
        <li>
          Aparece “Portfólio empresarial”: carrega em <Ink>+ Portfólio empresarial</Ink>.
        </li>
        <li>
          Se ainda não tens nenhum: <Ink>Criar portfólio</Ink> → nome <Ink>K0bra</Ink> → o teu nome e email → <Ink>Criar</Ink>. É grátis.
        </li>
        <li>
          Escolhe o portfólio <Ink>K0bra</Ink> → <Ink>Conectar</Ink> (ou <Ink>Salvar</Ink>). O aviso laranja desaparece.
        </li>
      </Lines>
    ),
    config: (
      <Lines>
        <li>
          Na mesma página (“login unificado”), desce até à parte de <Ink>configuração</Ink> (algo como “Configurar seu app” ou
          “Configurações”) → <Ink>Criar configuração</Ink>.
        </li>
        <li>
          Nome: <Ink>K0bra admin</Ink>.
        </li>
        <li>
          Tipo de token: <Ink>Usuário do sistema</Ink> · Expiração: <Ink>Nunca</Ink>.
        </li>
        <li>
          Ativos: escolhe a <Ink>conta do Instagram da loja</Ink>.
        </li>
        <li>
          Permissões: marca <Ink>instagram_basic</Ink> e <Ink>instagram_content_publish</Ink>.
        </li>
        <li>
          <Ink>Criar</Ink> → depois <Ink>Gerar token</Ink> → <Ink>Copiar</Ink>. Só aparece uma vez: deixa essa aba aberta e passa logo ao
          próximo passo. Nunca mandes o token no chat.
        </li>
        <li className="list-none text-[13px] text-faint">
          Se algum nome for diferente no teu ecrã, manda uma captura ao Claude.
        </li>
      </Lines>
    ),
    vercel: (
      <Lines>
        <li>
          Noutra aba: <Ink>vercel.com</Ink> → o projeto da loja → <Ink>Settings</Ink> → <Ink>Environment Variables</Ink>.
        </li>
        <li>
          Key: <code className="rounded bg-cloud px-1 text-ink">INSTAGRAM_ACCESS_TOKEN</code> · Value: cola o token → <Ink>Save</Ink>.
        </li>
        <li>
          <Ink>Deployments</Ink> → nos <Ink>⋯</Ink> do primeiro da lista → <Ink>Redeploy</Ink>.
        </li>
        <li className="list-none text-[13px] text-faint">
          Espera 2 minutos e recarrega esta página — este passo fica ✓ sozinho.
        </li>
      </Lines>
    ),
    check: (
      <div className="flex flex-col gap-2 text-[14px] leading-relaxed text-mute">
        <p>A loja está a procurar a conta do Instagram com essa chave.</p>
        {error && (
          <p className="rounded-md bg-[color:var(--danger-bg)] px-3 py-2 text-[13px] text-[color:var(--danger-fg)]">{error}</p>
        )}
        <p className="text-[13px] text-faint">
          Se não ficar ✓: confirma que no passo 4 escolheste a conta da loja como ativo e as 2 permissões. Manda uma captura deste erro ao
          Claude.
        </p>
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
