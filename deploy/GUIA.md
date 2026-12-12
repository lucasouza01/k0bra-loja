# Mudar a loja para Oracle Cloud + Cloudflare (0 €/mês)

A loja passa a correr num servidor grátis da Oracle. O Cloudflare dá o HTTPS
e liga o domínio ao servidor por um túnel (sem portas abertas). A base de
dados (Neon) e os ficheiros (Vercel Blob) ficam iguais — nada se perde.

Tempo: ~30–45 min, uma vez. **Nunca mandes chaves/tokens no chat.**

---

## 1. GitHub — token só de leitura (2 min)

1. Abre https://github.com/settings/personal-access-tokens/new
2. Nome: `servidor k0bra` · Expiração: a mais longa possível
3. **Repository access** → *Only select repositories* → `k0bra-loja`
4. **Permissions** → *Contents* → **Read-only**
5. **Generate token** → copia o `github_pat_…` para um sítio seguro (notas).

## 2. Cloudflare — domínio + túnel (10 min)

1. Cria conta em https://dash.cloudflare.com/sign-up (plano **Free**).
2. **Add a domain** → `k0bra.store` → plano **Free**.
3. Na lista de registos DNS que ele copia:
   - **Apaga** os de `k0bra.store` e `www` que apontam para a Vercel
     (`76.76.21.21` ou `cname.vercel-dns.com`).
   - **Mantém todos os outros** (email/Resend, TikTok, Google — TXT, MX…).
4. O Cloudflare mostra **2 nameservers**. No site onde compraste o domínio,
   troca os nameservers por esses dois. (Pode levar de minutos a algumas horas.)
5. **Túnel**: menu **Networks → Tunnels** (ou *Zero Trust → Networks →
   Tunnels*) → **Create a tunnel** → **Cloudflared** → nome `k0bra` → Save.
   - No ecrã de instalação aparece um comando com um texto longo que começa
     por `eyJ…` — **copia só esse texto** (é o token do túnel).
   - **Next** → *Public hostnames* (ou *Published application routes*):
     - Subdomain `www` · Domain `k0bra.store` · Service **HTTP** · URL `localhost:3000`
     - Adiciona outro: Subdomain *vazio* · Domain `k0bra.store` · **HTTP** · `localhost:3000`
6. **Rules → Redirect Rules** → *Create rule* → modelo **"Redirect from root
   to WWW"** → Deploy. (k0bra.store → www.k0bra.store)

## 3. Oracle Cloud — o servidor (15 min)

1. Cria conta em https://www.oracle.com/cloud/free/
   - **Home region: UK South (London)** — fica ao lado da base de dados e
     **não se pode mudar depois**.
   - Pede cartão só para confirmar identidade; os recursos *Always Free* não
     são cobrados.
2. **Compute → Instances → Create instance**
   - **Image**: *Canonical Ubuntu 24.04*
   - **Shape**: *Ampere* → `VM.Standard.A1.Flex` → **2 OCPU, 12 GB** (grátis até 4/24)
     - Se der *"Out of capacity"*, troca de *Availability domain* ou tenta mais tarde.
   - **Networking**: deixa o que vem (rede nova, IP público ✓).
   - **SSH keys**: *Generate a key pair* → **Save private key** (guarda o ficheiro!).
   - **Show advanced options → Management → Initialization script** →
     *Paste cloud-init script* → cola **todo** o ficheiro
     `deploy/oracle-cloud-init.sh`.
   - **Create**. Espera ~5 min até ficar *Running* e copia o **Public IP**.
3. (Recomendado) **Billing → Upgrade to Pay As You Go**: continua 0 € com os
   recursos grátis, e a Oracle deixa de poder apagar a máquina por "estar
   parada". Põe um **Budget** de 1 € com alerta por email.

## 4. Configurar o servidor (10 min)

1. No computador, abre o **Terminal** (Mac) ou **PowerShell** (Windows):
   ```
   ssh -i CAMINHO/DA/CHAVE.key ubuntu@IP_PUBLICO
   ```
   (Mac: antes, `chmod 600 CAMINHO/DA/CHAVE.key`.) Responde `yes`.
2. Corre:
   ```
   sudo k0bra-setup
   ```
   - Cola o **token do GitHub** (não aparece ao colar — é normal) → Enter.
   - Abre o ficheiro das variáveis: copia **cada valor** da Vercel
     (*Settings → Environment Variables*) para a linha com o mesmo nome.
     Toda a variável que existe na Vercel vem para aqui. Grava: **Ctrl+O**,
     Enter, **Ctrl+X**.
   - Cola o **token do túnel** (`eyJ…`) → Enter.
   - Espera 3–6 min → **✓ Pronto**.
3. Teste: https://www.k0bra.store/api/version → `"host":"server"`.

## 5. Depois

- **Atualizações**: cada mudança no GitHub (main) é instalada sozinha em
  2–6 min. Se uma versão falhar, a loja fica na anterior.
- **Relógio** (TikTok/Instagram/YouTube, emails diários): já corre no
  servidor. O cron-job.org pode ficar ou ser desligado.
- **Vercel**: quando a loja estiver no ar pelo servidor, em *Project →
  Settings → Domains* remove `k0bra.store` e `www`. **Não apagues o Blob**
  (Storage) — as fotos/vídeos continuam lá.
- Revolut, TikTok, Instagram, YouTube: mesmo domínio, nada a mudar.

### Comandos úteis (no servidor)

| O quê | Comando |
|---|---|
| Ver registos da loja | `journalctl -u k0bra -f` |
| Ver última atualização | `journalctl -u k0bra-update -n 30` |
| Forçar atualização agora | `sudo bash /opt/k0bra/repo/deploy/server/release.sh --force` |
| Reiniciar a loja | `sudo systemctl restart k0bra` |
| Editar variáveis | `sudo nano /opt/k0bra/.env` e depois reiniciar (as `NEXT_PUBLIC_*` pedem *forçar atualização*) |
