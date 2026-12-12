#!/bin/bash
# K0bra — one-time server setup (run by `sudo k0bra-setup`, safe to re-run).
# Env file → Cloudflare Tunnel → systemd services → clock → first build.
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "Corre com sudo."; exit 1; }
HERE=$(cd "$(dirname "$0")" && pwd)
ENV=/opt/k0bra/.env

# 1. Variables (values copied from Vercel by the owner — never shown here)
if [ ! -s "$ENV" ]; then
  install -m 640 -o root -g k0bra "$HERE/env.template" "$ENV"
fi
chown root:k0bra "$ENV"; chmod 640 "$ENV"
need() { grep -Eq "^$1=.+" "$ENV"; }
if ! need DATABASE_URL || ! need AUTH_SECRET || ! need ADMIN_EMAIL || ! need ADMIN_PASSWORD || ! need CRON_SECRET; then
  echo
  echo "Falta preencher /opt/k0bra/.env com os valores da Vercel."
  echo "Vai abrir agora. Cola cada valor a seguir ao '=', grava com Ctrl+O, Enter, e sai com Ctrl+X."
  read -rp "Enter para abrir… " _
  nano "$ENV"
  if ! need DATABASE_URL || ! need AUTH_SECRET || ! need ADMIN_EMAIL || ! need ADMIN_PASSWORD || ! need CRON_SECRET; then
    echo "Ainda faltam DATABASE_URL / AUTH_SECRET / ADMIN_EMAIL / ADMIN_PASSWORD / CRON_SECRET. Corre outra vez: sudo k0bra-setup"
    exit 1
  fi
fi

# 2. Cloudflare Tunnel (no open ports, HTTPS by Cloudflare)
if ! systemctl is-active --quiet cloudflared; then
  echo
  echo "Cola o token do túnel do Cloudflare (o texto longo que começa por eyJ…) e carrega Enter:"
  read -rs TUNNEL; echo
  [ -n "$TUNNEL" ] || { echo "Sem token do túnel."; exit 1; }
  cloudflared service install "$TUNNEL"
fi

# 3. Services: the store, the auto-update timer, the clock
install -m 644 "$HERE/k0bra.service" /etc/systemd/system/k0bra.service
install -m 644 "$HERE/k0bra-update.service" /etc/systemd/system/k0bra-update.service
install -m 644 "$HERE/k0bra-update.timer" /etc/systemd/system/k0bra-update.timer
install -m 644 "$HERE/k0bra.cron" /etc/cron.d/k0bra
systemctl daemon-reload
systemctl enable k0bra.service k0bra-update.timer cron >/dev/null

# 4. First build + start (takes ~3–6 min)
echo; echo "A construir a loja (3–6 min)…"
bash "$HERE/release.sh" --force
systemctl start k0bra-update.timer

echo
echo "✓ Pronto. A loja corre neste servidor."
echo "  Teste local:   curl -s http://127.0.0.1:3000/api/version"
echo "  Registos:      journalctl -u k0bra -f"
echo "  Atualiza sozinha a cada 2 min a partir do GitHub (main)."
