# Pôr a loja na Cloudflare (Workers Paid)

O código já está pronto e testado no motor da Cloudflare (ver o fim). Faltam
os passos na tua conta. **Nunca mandes chaves/valores no chat** — só os IDs
(o passo 1 diz quais), que não são segredos.

Ordem: **1 recursos → 2 ligar o GitHub → 3 teste (cópia da base de dados) →
4 produção → 5 domínio → 6 proteções.** Nada muda na loja até ao passo 5.

---

## 1. Criar os 3 recursos (10 min)

**a) Cópia da base de dados para o teste (Neon)**
console.neon.tech → projeto → **Branches → Create branch** → nome `staging`,
a partir de `production` → Create. Depois **Connect** → escolhe o branch `staging`,
**desliga "Connection pooling"** → copia o endereço (`postgresql://…`).

**b) Hyperdrive** (ligação rápida à base de dados)
dash.cloudflare.com → **Storage & databases → Hyperdrive → Create** →
nome `k0bra-db` → cola o endereço do branch `staging` → Create.

**c) KV** → *Storage & databases → KV → Create* → nome `k0bra-cache`.

**d) D1** → *Storage & databases → D1 → Create* → nome `k0bra-tag-cache`.

✅ Feito (17 dez): os 3 IDs já estão no `wrangler.jsonc`. Passo 2 ✅ (deploy Ready).

## 2. Ligar o GitHub (5 min) — depois de eu pôr os IDs

*Workers & Pages → Create → Import a repository* → GitHub → autoriza só o
`k0bra-loja` → escolhe-o e preenche:

| Campo | Valor |
|---|---|
| Project name | `k0bra-loja` (tem de ser este) |
| Production branch | `main` |
| Build command | `npx opennextjs-cloudflare build` |
| Deploy command | `npx opennextjs-cloudflare deploy` |
| Non-production branch deploy command | `npx opennextjs-cloudflare upload` |

**Deploy.** A primeira construção demora ~5–8 min. A partir daí, cada
mudança no `main` é publicada sozinha; os outros ramos dão um link de
pré-visualização.

## 3. Teste com a cópia da base de dados

*Workers & Pages → k0bra-loja → Settings → **Runtime variables and secrets**
(separador Production) → + Add variable*, tipo **Secret** — não em "Build"
(a loja não as vê) nem como Text (cada deploy apaga-as). **Só estas**, de propósito (sem pagamentos, emails nem
redes sociais — assim o teste não cobra, não envia emails nem publica nada):

| Nome | Valor |
|---|---|
| `AUTH_SECRET` | uma frase longa nova, **diferente** da Vercel |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | os teus |
| `CRON_SECRET` | uma frase qualquer |
| `SITE_URL` | o endereço `https://k0bra-loja.<…>.workers.dev` |

Carrega **Deploy** (aplica logo). Depois abre:
- `…workers.dev/api/version` → `"host":"cloudflare"`
- `…workers.dev/api/health` → `"ok":true`
- a loja, uma camisola, o saco, o checkout (fazer encomenda: fica PENDING na
  **cópia**), `/admin` (entra e muda um preço → aparece na loja).

Manda-me fotos se algo falhar.

## 4. Produção

1. **Hyperdrive → k0bra-db → Settings → Edit** → troca pelo endereço do
   branch **`production`** (sem pooling).
2. **Variables and Secrets** → muda `AUTH_SECRET` para o **mesmo valor da
   Vercel** (senão as contas do TikTok/YouTube ligadas deixam de abrir) e
   `SITE_URL` = `https://www.k0bra.store`. Acrescenta **todas as outras da
   Vercel** com o mesmo nome e valor:
   `REVOLUT_SECRET_KEY`, `REVOLUT_WEBHOOK_SECRET`, `REVOLUT_ENV`,
   `REVOLUT_API_VERSION`, `NEXT_PUBLIC_REVOLUT_PUBLIC_KEY`, `RESEND_API_KEY`,
   `EMAIL_FROM`, `EMAIL_REPLY_TO`, `ADMIN_NOTIFY_EMAIL`, `ANTHROPIC_API_KEY`,
   `BLOB_READ_WRITE_TOKEN` (com este nome exato), `TIKTOK_CLIENT_KEY`,
   `TIKTOK_CLIENT_SECRET`, `INSTAGRAM_*`, `META_*`, `YOUTUBE_CLIENT_ID`,
   `YOUTUBE_CLIENT_SECRET`, `NEXT_PUBLIC_*` (pixels). `DATABASE_URL` **não**
   é preciso (vem do Hyperdrive).
3. **Deploy**. Testa como no passo 3 e faz **1 encomenda de teste** (fica
   PENDING; no admin podes marcá-la como cancelada).

## 5. Domínio (só depois do passo 4 estar bem)

1. Cloudflare → **Add a domain** → `k0bra.store` → plano **Free**. Ela copia
   os registos DNS atuais. **Confere** que estão lá os de email (MX, TXT,
   Resend/DKIM) e as verificações (Google, TikTok…).
2. **Apaga** na Cloudflare os registos `www` e `@` que apontam para a Vercel
   (`cname.vercel-dns.com` / `76.76.21.21`).
3. Na **Hostinger** → Domínios → k0bra.store → **Nameservers** → muda para
   os 2 que a Cloudflare mostra. Espera o email "active" (minutos a horas).
4. *Workers → k0bra-loja → Settings → Domains & Routes → Add → Custom
   domain* → `www.k0bra.store`, e de novo para `k0bra.store`.
5. Teste: `https://www.k0bra.store/api/version` → `"host":"cloudflare"`.

✅ Feito (18 dez 2026): nameservers `apollo` / `margot.ns.cloudflare.com`
(antes `ns1/ns2.vercel-dns.com`, postos na Hostinger). A cópia automática
encheu a zona (200/200) com registos A falsos do "wildcard" da Vercel —
foram todos apagados, mais o CNAME `_domainconnect` e os 3 CAA. Ficaram os
2 TXT (Google, `resend._domainkey`) + os CNAME do Resend `rsend` e `send`
(**DNS only**, nuvem cinzenta). Sem MX (a loja não recebe emails no
domínio). `www` e `k0bra.store` = Custom domains do Worker. Sem Revolut
por agora (encomendas ficam "Por pagar").

## 6. Proteções e relógio (5 min)

- **Alertas de gastos**: *Manage account → Notifications → Add →
  "Usage Based Billing"* → email.
- **Robôs**: no domínio → *Security → Bots* → liga **"Block AI bots"**
  (Google e Bing continuam a entrar).
- **Relógio**: a Cloudflare já chama o relógio de 5 em 5 min, o diário às
  07:00 e o "descobrir" às 05:30 (UTC). No **cron-job.org desliga** as 3
  tarefas da K0bra.
- Vercel: remove os domínios só no fim. **Não apagues o Blob.**

---

## Voltar atrás

- Uma mudança má: *Deployments → versão anterior → Rollback* (segundos).
- Tudo: na Hostinger repõe os nameservers antigos (`ns1.vercel-dns.com`,
  `ns2.vercel-dns.com`). A Vercel volta a 11 jan
  2027 e o código continua a funcionar lá e no Cloud Run.

## O que foi testado (17 dez 2026, motor da Cloudflare em local)

Loja (en/pt, listas, camisola, pesquisa, sitemap, robots, bloqueio de robôs),
checkout → encomenda gravada, emails registados, admin (20 páginas, edição de
preço aparece logo na loja), envio de fotos (PNG/JPEG/WebP → JPEG, miniaturas,
quadrado do Instagram), relógios (Cron), versão normal (Vercel/Cloud Run)
continua a construir e a correr. **Não testável daqui**: a conta Cloudflare,
o Neon real, o Blob da Vercel, Revolut/TikTok/Instagram/YouTube reais.
