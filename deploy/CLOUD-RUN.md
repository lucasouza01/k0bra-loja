# Pôr a loja no Google Cloud Run (0 €/mês)

A loja passa a correr no **Google Cloud Run** (região Bélgica, ao lado da base
de dados em Londres). Cada mudança no GitHub é instalada sozinha. A base de
dados (Neon) e as fotos ficam iguais — nada se perde.

Tempo: ~45 min, uma vez. **Nunca mandes chaves/valores no chat.**

> Custo: a parte grátis do Cloud Run (≈ 2 milhões de pedidos e 180 000
> segundos de CPU por mês) chega para a loja. O passo 2 põe um alerta de 1 €
> para saberes logo se algum dia passar.

---

## 1. Conta e projeto (10 min)

1. Abre https://console.cloud.google.com com a tua conta Google.
2. Aceita os termos e **ativa a faturação** (*Billing → Link a billing
   account*): pede cartão. Se aparecer "crédito grátis de 300 $", aceita.
3. Em cima, **Selecionar projeto → Novo projeto** → nome `k0bra` → Criar.
   Confirma que o projeto `k0bra` está selecionado.

## 2. Alerta de gastos (2 min)

*Billing → Budgets & alerts → Create budget* → nome `k0bra` → valor **1 €** →
alertas a 50 % / 100 % → Finish. (É só um aviso por email; não corta nada.)

## 3. Criar o serviço ligado ao GitHub (15 min)

1. Abre https://console.cloud.google.com/run → **Create service** (Criar
   serviço). Se pedir para ativar APIs (Cloud Run, Cloud Build, Artifact
   Registry), carrega **Enable**.
2. Escolhe **Continuously deploy from a repository** → **Set up with Cloud
   Build**:
   - *Repository provider*: **GitHub** → autoriza → **Install Google Cloud
     Build** só no repositório `k0bra-loja`.
   - *Repository*: `lucasouza01/k0bra-loja` → Next.
   - *Branch*: `^main$` · *Build type*: **Dockerfile** · *Source location*:
     `/Dockerfile` → Save.
3. **Service name**: `k0bra` · **Region**: **europe-west1 (Belgium)**.
4. **Authentication**: **Allow public access** (Allow unauthenticated).
5. **Billing**: **Request-based**.
6. **Service scaling**: *Minimum* `0` · *Maximum* `2`.
7. Abre **Container(s), Volumes, Networking, Security**:
   - **Container port**: `8080`
   - **Memory**: `1 GiB` · **CPU**: `1`
   - **Request timeout**: `300`
   - **Startup CPU boost**: ligado
   - Separador **Variables & Secrets → Add variable**: cria **cada variável
     da Vercel** (*Vercel → Settings → Environment Variables*) com o **mesmo
     nome e o mesmo valor**. Obrigatórias: `DATABASE_URL`, `AUTH_SECRET`,
     `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `CRON_SECRET`, e acrescenta
     `SITE_URL` = `https://www.k0bra.store`. Depois todas as outras
     (Revolut, Blob, Resend, TikTok, Instagram, YouTube, `NEXT_PUBLIC_…`).
8. **Create**. A primeira construção demora 5–10 min. No fim aparece um
   endereço tipo `https://k0bra-xxxxx.europe-west1.run.app`.
9. Teste: abre esse endereço + `/api/version` → deve mostrar
   `"host":"cloudrun"`. Abre também o endereço sozinho → a loja.

## 4. Limpar imagens antigas (2 min) — para ficar em 0 €

*Artifact Registry* (https://console.cloud.google.com/artifacts) → repositório
`cloud-run-source-deploy` → **Edit** → *Cleanup policies* → **Add policy**:
*Keep most recent versions* → **1** → Save. (O espaço grátis é 0,5 GB.)

## 5. Ligar o domínio (10 min + espera do DNS)

1. Cloud Run → serviço `k0bra` → **Manage custom domains** (ou *Integrations →
   Custom domains*) → **Add mapping** → serviço `k0bra` → domínio
   `www.k0bra.store`.
2. Se pedir para **verificar o domínio**: segue o link (Google Search Console)
   → ele dá um registo **TXT** → cria-o onde geres o DNS do domínio (Vercel →
   Domains, ou o site onde compraste o domínio) → Verify.
3. A Google mostra os registos a criar. No teu DNS:
   - **Apaga** os registos de `www` e `@` (raiz) que apontam para a Vercel
     (`cname.vercel-dns.com` / `76.76.21.21`).
   - Cria **`www` → CNAME → `ghs.googlehosted.com`**.
   - **Mantém todos os outros** (email/Resend, TikTok, Google — TXT, MX…).
4. Repete o *Add mapping* para **`k0bra.store`** (sem www): a Google dá 4
   registos **A** e 4 **AAAA** → cria-os no DNS.
5. O certificado HTTPS aparece sozinho (15 min a algumas horas). Teste:
   https://www.k0bra.store/api/version → `"host":"cloudrun"`.

## 6. Relógio (cron-job.org) (5 min)

O relógio que já tens (`/api/cron/tiktok?key=…`) continua igual — o domínio é
o mesmo. Acrescenta **2 tarefas** em cron-job.org (substitui `SEGREDO` pelo
valor do teu `CRON_SECRET` — só lá, nunca no chat):

| Nome | URL | Quando |
|---|---|---|
| K0bra diário | `https://www.k0bra.store/api/cron/daily?key=SEGREDO` | todos os dias 07:00 (UTC) |
| K0bra descobrir | `https://www.k0bra.store/api/cron/discover?key=SEGREDO` | todos os dias 05:30 (UTC) |

E põe o relógio do TikTok de **10 em 10 minutos** (mantém a loja "acordada"
e ainda fica dentro da parte grátis).

## 7. Depois

- **Atualizações**: cada mudança no GitHub (main) → o Cloud Build constrói e
  o Cloud Run troca sozinho (5–10 min). Se a construção falhar, a loja fica
  na versão anterior.
- **Vercel**: remove `k0bra.store` e `www` em *Project → Settings → Domains*.
  **Não apagues o Blob** (Storage) — fotos/vídeos continuam lá.
- Revolut, TikTok, Instagram, YouTube: mesmo domínio, nada a mudar.
- A primeira visita depois de ~15 min sem ninguém demora 2–5 s (a loja
  "acorda"); as seguintes são rápidas.
- O preço aproximado em moeda local (≈ R$…) deixa de aparecer — o Cloud Run
  não diz o país do visitante. Tudo continua em euros, como sempre.
