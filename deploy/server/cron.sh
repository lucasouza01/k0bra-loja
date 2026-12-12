#!/bin/bash
# K0bra clock: call one cron route of the local store with CRON_SECRET.
# Usage: cron.sh /api/cron/daily
set -u
SECRET=$(grep -E '^CRON_SECRET=' /opt/k0bra/.env | head -1 | cut -d= -f2- | sed -e 's/^["'"'"']//' -e 's/["'"'"']$//')
[ -n "$SECRET" ] || exit 0
curl -fsS --max-time 600 -o /dev/null -H "Authorization: Bearer $SECRET" "http://127.0.0.1:3000$1"
