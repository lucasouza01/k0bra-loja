#!/bin/bash
# K0bra — build and switch to the latest commit of main (zero-ish downtime).
# Runs every 2 min from k0bra-update.timer; does nothing when nothing changed.
# Each commit is built in its own folder; `current` is switched only after a
# good build, and switched BACK if the new one doesn't answer /api/version.
set -euo pipefail
# Run from a copy: `git reset` below may rewrite this very file mid-run.
if [ -z "${K0BRA_RELEASE_COPY:-}" ]; then
  cp "$0" /tmp/k0bra-release.sh
  K0BRA_RELEASE_COPY=1 exec bash /tmp/k0bra-release.sh "$@"
fi
ROOT=/opt/k0bra
REPO=$ROOT/repo
ENV=$ROOT/.env
FORCE=${1:-}
export GIT_ASKPASS=/usr/local/bin/k0bra-git-askpass
export PATH=/usr/local/bin:$PATH

exec 9>"$ROOT/.release.lock"
flock -n 9 || exit 0

git -C "$REPO" fetch -q origin main
SHA=$(git -C "$REPO" rev-parse origin/main)
CUR=$(readlink -f "$ROOT/current" 2>/dev/null | xargs -r basename || true)
if [ "$SHA" = "$CUR" ] && [ "$FORCE" != "--force" ]; then exit 0; fi
# A commit that failed to build is not retried until a new one arrives.
if [ -f "$ROOT/.failed" ] && [ "$(cat "$ROOT/.failed")" = "$SHA" ] && [ "$FORCE" != "--force" ]; then exit 0; fi
git -C "$REPO" reset -q --hard "$SHA"

DIR=$ROOT/releases/$SHA
echo "[k0bra] build $SHA"
rm -rf "$DIR.tmp"; mkdir -p "$DIR.tmp"
git -C "$REPO" archive "$SHA" | tar -x -C "$DIR.tmp"
echo "GIT_SHA=$SHA" > "$DIR.tmp/.release"
chown -R k0bra:k0bra "$DIR.tmp"
if ! runuser -u k0bra -- env HOME=/home/k0bra bash -c "cd '$DIR.tmp' && npm ci --no-audit --no-fund --loglevel=error && npx prisma generate && node deploy/server/with-env.mjs '$ENV' node node_modules/next/dist/bin/next build"; then
  echo "[k0bra] BUILD FAILED $SHA — a loja continua na versão anterior"
  echo "$SHA" > "$ROOT/.failed"; rm -rf "$DIR.tmp"; exit 1
fi
rm -rf "$DIR"; mv "$DIR.tmp" "$DIR"

PREV=$(readlink -f "$ROOT/current" 2>/dev/null || true)
ln -sfn "$DIR" "$ROOT/current.new" && mv -T "$ROOT/current.new" "$ROOT/current"
systemctl restart k0bra

ok=""
for _ in $(seq 1 45); do
  sleep 2
  if curl -fsS --max-time 5 http://127.0.0.1:3000/api/version | grep -q "$SHA"; then ok=1; break; fi
done
if [ -z "$ok" ]; then
  echo "[k0bra] nova versão não respondeu — a voltar à anterior"
  echo "$SHA" > "$ROOT/.failed"
  if [ -n "$PREV" ] && [ -d "$PREV" ]; then
    ln -sfn "$PREV" "$ROOT/current.new" && mv -T "$ROOT/current.new" "$ROOT/current"
    systemctl restart k0bra
  fi
  exit 1
fi
rm -f "$ROOT/.failed"
echo "[k0bra] live $SHA"

# Keep the 3 newest builds (+ current).
LIVE=$(readlink -f "$ROOT/current")
ls -1dt "$ROOT"/releases/*/ 2>/dev/null | sed 's#/$##' | tail -n +4 | while read -r d; do
  [ "$d" = "$LIVE" ] || rm -rf "$d"
done
