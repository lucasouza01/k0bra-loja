# Migração para Cloudflare — auditoria e plano (14 dez 2026)

Estado (17 dez): **Fase 1 feita e testada** — ver `deploy/CLOUDFLARE.md` para
os passos na conta. Nada mudou ainda na loja online, no DNS nem na base de dados.

## 1. Veredicto

**É possível com Workers Paid (5 $/mês), sem reconstruir a loja.** Testado:

- `@opennextjs/cloudflare` 1.21 suporta o Next 16.4.6 da loja.
- A loja **constrói** para Workers sem mudanças: **4,97 MB comprimido** (limite
  pago 10 MB; o grátis é 3 MB → confirma que o plano grátis não serve).
- Ficheiros estáticos (CSS, JS, fotos em `public/`): 13 MB, servidos pela CDN
  da Cloudflare **sem contar CPU nem pedidos**.
- Cripto no motor real (workerd): scrypt (palavras-passe), AES-GCM (tokens
  TikTok/Instagram/YouTube), HMAC, timingSafeEqual, randomBytes/randomInt,
  `dns.lookup`, `net.isIP` → **funcionam**.

Mas **não corre sem adaptações**: há 7 pontos (secção 3). Nenhum muda o
design, os dados ou as funcionalidades.

> "Cloudflare Pages": para Next.js moderno a Cloudflare usa **Workers com
> Static Assets** (o antigo `next-on-pages` está descontinuado). É a mesma CDN,
> com HTTPS, domínio, GitHub e previews — só muda o nome do produto.

## 2. Auditoria do projeto

| Área | O que existe |
|---|---|
| Framework | Next.js 16.4.6 (App Router, TypeScript), React 19.3, Tailwind 4, next-intl 4 (en/pt/es/fr) |
| Páginas | Loja e admin renderizados no servidor (`force-dynamic`), cache de dados com `unstable_cache` + tags (21 ficheiros) |
| API routes | 36: admin (upload, produtos CSV, TikTok/Instagram), cron (tiktok, daily, discover), img, media, pay, revolut/webhook, OAuth TikTok/Instagram/YouTube, track, unsubscribe, health, version |
| Server Actions | Sim, em todo o admin, checkout, conta, avaliações, raspadinha |
| Middleware | `src/proxy.ts` (Next 16 "proxy", Node): bloqueio de robôs + idioma |
| Autenticação | JWT em cookie (`jose`): admin (env) e clientes (scrypt) |
| Base de dados | PostgreSQL na **Neon** (Londres), Prisma 6.19 |
| Ficheiros | Vercel Blob (privado) + fotos na base de dados (`TikTokMedia`) + fotos das camisolas no CDN do Shopify + `public/` |
| Integrações | Revolut (pagamentos + webhook), Resend (email), Anthropic, TikTok, Instagram/Meta, YouTube, câmbio (open.er-api.com), pixels |
| Relógios | cron-job.org → `/api/cron/tiktok`, `/daily`, `/discover`; `after()` no admin |
| Presença | `Tracker` (sinal a cada 60 s, máx. 10 por página) → `/api/track`. Sem WebSockets |
| WhatsApp | Só links `wa.me` (no navegador) — sem servidor |
| Variáveis | `DATABASE_URL`, `AUTH_SECRET`, `ADMIN_*`, `CRON_SECRET`, `SITE_URL`, Revolut, Resend, Anthropic, Meta/Instagram, TikTok, YouTube, `BLOB_READ_WRITE_TOKEN`, `NEXT_PUBLIC_*` |

## 3. Incompatibilidades e solução

| # | Problema na Cloudflare | Solução (sem mudar o que o cliente vê) |
|---|---|---|
| 1 | **sharp** (redimensionar fotos) não corre em Workers. Usado em 7 ficheiros: `/api/img`, miniaturas do admin, fotos de carrosséis TikTok, quadrados do Instagram, uploads | Fotos das camisolas: o **CDN do Shopify redimensiona sozinho** (`?width=480` → WebP, testado: 168 KB → 19 KB, cache 1 ano) → **0 CPU**. Resto: módulo `image-ops` com sharp no Node e WebAssembly (jSquash) nos Workers |
| 2 | **Prisma** sem motor nativo; e um Worker não pode reutilizar uma ligação entre pedidos | Adaptador `@prisma/adapter-pg` + **Hyperdrive** (pool de ligações junto à Neon, incluído no plano). Cliente por pedido, sem mudar os ~200 sítios que usam `prisma` |
| 3 | Middleware em Node é "experimental, não mantido" no OpenNext (aviso no build) | Passar `proxy.ts` para `middleware.ts` em runtime edge (suportado oficialmente). Mesmo código |
| 4 | Cache de dados (`unstable_cache` + `bust()`) precisa de armazenamento partilhado, senão uma edição no admin não aparece em todos os servidores | Cache em **KV** + tags em **D1** (ambos incluídos nos 5 $) |
| 5 | Memória 128 MB: o envio para o YouTube e o download de vídeos do TikTok carregam o vídeo inteiro na memória | Enviar em *stream* (pedaço a pedaço) |
| 6 | `/api/version` lê um ficheiro do disco | Valor gravado no build |
| 7 | Vercel Blob: a conta Vercel está bloqueada — **não sei se o Blob ainda responde** | Testar primeiro. Se não responder: **R2** (10 GB grátis) — precisa da tua autorização |

Fica igual e funciona: checkout, Revolut, emails, contas, admin, avaliações,
afiliados, OAuth (mesmo domínio → mesmos URIs), ficheiros de verificação do
TikTok, SEO/sitemap/robots, URLs. **Volta** o preço aproximado em moeda local
(a Cloudflare diz o país do visitante).

## 4. Poupar CPU

| Fonte (estimativa) | Hoje | Na Cloudflare |
|---|---|---|
| Fotos das camisolas `/api/img` | sharp em cada tamanho novo | Direto do CDN do Shopify → **0** |
| Pré-carregamento | Já desligado (13 dez) | Igual |
| Robôs | Bloqueio no código (403) | + regra **WAF** grátis e "Block AI bots": bloqueados **antes** do Worker → 0 custo. Google/Bing nunca bloqueados |
| Imagens lazy | `loading="lazy"` nos cartões | Igual |
| Relógio | cron-job.org | **Cron Triggers** da Cloudflare (incluído) ou manter cron-job.org |
| Catálogo | cache 1 leitura por pedido | KV (partilhado) |
| Base de dados longe | — | **Smart Placement**: o Worker corre junto de Londres |

## 5. Custos (estimativa)

| Item | Custo |
|---|---|
| Workers Paid (inclui 10 M pedidos, 30 M ms CPU, KV, D1, Hyperdrive, Cron, Builds) | **5 $/mês** (+ IVA) |
| Ficheiros estáticos | 0 |
| Fotos das camisolas (Shopify) | 0 |
| DNS Cloudflare (plano grátis) | 0 — o domínio continua registado na Hostinger |
| R2 (só se o Blob não funcionar) | 0 até 10 GB |
| Neon | igual a hoje |

CPU estimado: página ≈ 20–60 ms; foto de carrossel ≈ 0,2–0,5 s (WASM);
relógio ≈ 50 ms por volta. Ordem de grandeza: **1–5 M ms/mês** para os 30 M
incluídos. Pedidos: bem abaixo dos 10 M.

**Atenção:** a Cloudflare **não tem limite máximo de gasto** no Workers Paid.
Proteções: limite de CPU por pedido (`limits.cpu_ms`), regra de rate-limit no
WAF, alertas de faturação por email. Pior caso realista (ataque de 10 M
pedidos extra): ≈ +9 $ nesse mês.

## 6. Plano

**Fase 1 — código (eu, sem tocar em produção)**
1. Pontos 1–6 da secção 3, mantendo Vercel/Cloud Run a funcionar.
2. `wrangler.jsonc`, `open-next.config.ts`, cron handler.
3. Testes no motor da Cloudflare em local com Postgres local: todas as
   páginas, admin, produtos, stock, encomenda completa, uploads, telemóvel.
4. Commit + push (não muda nada online: a Vercel está bloqueada).

**Fase 2 — staging (precisa de ti)**
5. Conta Cloudflare + Workers Paid (aceita **cartão ou PayPal**).
6. Ligar o GitHub (Workers Builds: deploy automático do `main`, previews nos
   outros ramos, rollback no painel).
7. Criar Hyperdrive, KV, D1; copiar as variáveis como *secrets*.
8. Staging em `k0bra.<conta>.workers.dev` ligado a um **ramo da Neon** (cópia
   da base de dados, grátis) → testar encomendas sem tocar nos dados reais.

**Fase 3 — produção (precisa de ti)**
9. Staging ligado à base de dados real; 1 encomenda de teste marcada DEMO.
10. Domínio: adicionar `k0bra.store` à Cloudflare (grátis), copiar todos os
    registos (email, Resend, verificações), mudar os *nameservers* na
    Hostinger. **Só depois de tudo validado.**
11. Verificar `https://www.k0bra.store/api/version` → `"host":"cloudflare"`.

**Fase 4** — atualizar CLAUDE.md, guia de manutenção, relatório final.

## 7. Precisa da tua autorização

| Passo | Porquê |
|---|---|
| Criar conta Cloudflare + subscrever Workers Paid (5 $/mês) | Pagamento |
| Ligar o GitHub à Cloudflare | Acesso ao repositório |
| Criar Hyperdrive / KV / D1 | Recursos novos (incluídos nos 5 $) |
| Ramo da Neon para staging | Cópia da base de dados |
| R2 (só se o Blob falhar) | Serviço novo (grátis até 10 GB) |
| Encomenda de teste DEMO na base real | Escreve na base de dados real |
| Mudar nameservers na Hostinger | DNS |
| Remover os domínios da Vercel | Só no fim |

## 8. Preciso que me digas

1. **O Blob da Vercel ainda funciona?** Vercel → Storage → o teu Blob → abre
   um ficheiro. Se der erro, vamos para R2.
2. **Onde estão os nameservers** do domínio hoje: Hostinger ou Vercel?
   (Hostinger → Domínios → k0bra.store → DNS / Nameservers).

## 9. Rollback

- Código: `git revert` + push → nova versão automática; ou "Rollback" no painel
  da Cloudflare (Deployments).
- Domínio: repor os nameservers antigos na Hostinger.
- Vercel volta a 11 jan 2027 e o código continua compatível com ela e com o
  Cloud Run (Dockerfile mantido).
