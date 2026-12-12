#!/bin/bash
# K0bra — first boot of the Oracle Cloud server (Ubuntu 22.04/24.04, Ampere A1 or x86).
# Paste this whole file in Oracle → Create instance → "Show advanced options" →
# Management → "Paste cloud-init script". It installs Node 22, git and
# cloudflared and writes the `k0bra-setup` command. NO secrets here.
# (Also works by hand: `sudo bash oracle-cloud-init.sh`.)
set -euo pipefail
export DEBIAN_FRONTEND=noninteractive

apt-get update -y
apt-get install -y --no-install-recommends ca-certificates curl git xz-utils nano cron

# --- Node 22 (official build from nodejs.org, checksum verified) ---
case "$(uname -m)" in aarch64|arm64) ARCH=arm64 ;; x86_64) ARCH=x64 ;; *) echo "unsupported arch"; exit 1 ;; esac
if ! command -v node >/dev/null || ! node -v | grep -q '^v22\.'; then
  BASE=https://nodejs.org/dist/latest-v22.x
  FILE=$(curl -fsSL "$BASE/SHASUMS256.txt" | awk -v a="linux-$ARCH.tar.xz" '$2 ~ a"$" {print $2}' | head -1)
  SUM=$(curl -fsSL "$BASE/SHASUMS256.txt" | awk -v f="$FILE" '$2==f {print $1}')
  curl -fsSL "$BASE/$FILE" -o /tmp/node.tar.xz
  echo "$SUM  /tmp/node.tar.xz" | sha256sum -c -
  tar -xJf /tmp/node.tar.xz -C /usr/local --strip-components=1
  rm -f /tmp/node.tar.xz
fi

# --- cloudflared (Cloudflare's official apt repo) ---
if ! command -v cloudflared >/dev/null; then
  mkdir -p --mode=0755 /usr/share/keyrings
  curl -fsSL https://pkg.cloudflare.com/cloudflare-main.gpg -o /usr/share/keyrings/cloudflare-main.gpg
  echo 'deb [signed-by=/usr/share/keyrings/cloudflare-main.gpg] https://pkg.cloudflare.com/cloudflared any main' > /etc/apt/sources.list.d/cloudflared.list
  apt-get update -y && apt-get install -y cloudflared
fi

# --- app user + folders ---
id k0bra >/dev/null 2>&1 || useradd --system --create-home --home-dir /home/k0bra --shell /usr/sbin/nologin k0bra
mkdir -p /opt/k0bra/releases
chown k0bra:k0bra /opt/k0bra/releases

# --- swap (2 GB) so a build never runs out of memory on small shapes ---
if ! swapon --show | grep -q /swapfile; then
  fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
  grep -q /swapfile /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

# --- `sudo k0bra-setup`: asks for the GitHub token, clones, runs deploy/server/setup.sh ---
cat > /usr/local/bin/k0bra-setup <<'SETUP'
#!/bin/bash
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "Corre com sudo: sudo k0bra-setup"; exit 1; }
TOKEN_FILE=/opt/k0bra/.github-token
if [ ! -s "$TOKEN_FILE" ]; then
  echo "Cola o token do GitHub (só leitura, repositório k0bra-loja) e carrega Enter:"
  read -rs TOKEN; echo
  [ -n "$TOKEN" ] || { echo "Sem token."; exit 1; }
  umask 077; printf '%s' "$TOKEN" > "$TOKEN_FILE"
fi
export GIT_ASKPASS=/usr/local/bin/k0bra-git-askpass
if [ ! -d /opt/k0bra/repo/.git ]; then
  git clone --branch main https://x-access-token@github.com/lucasouza01/k0bra-loja.git /opt/k0bra/repo
else
  git -C /opt/k0bra/repo fetch -q origin main && git -C /opt/k0bra/repo reset -q --hard origin/main
fi
exec bash /opt/k0bra/repo/deploy/server/setup.sh
SETUP
cat > /usr/local/bin/k0bra-git-askpass <<'ASK'
#!/bin/sh
case "$1" in Username*) echo x-access-token ;; *) cat /opt/k0bra/.github-token ;; esac
ASK
chmod 755 /usr/local/bin/k0bra-setup /usr/local/bin/k0bra-git-askpass

echo "K0bra: base instalada. Próximo passo: sudo k0bra-setup"
