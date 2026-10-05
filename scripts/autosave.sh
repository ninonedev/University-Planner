#!/usr/bin/env bash

# Silent background autosave on local dev
INTERVAL=120 # check every 2 minutes
echo "🛡️  Autosave active. Monitoring workspace every ${INTERVAL}s..."

while true; do
  sleep $INTERVAL
  # Check if there are uncommitted modifications
  if ! git diff-index --quiet HEAD -- 2>/dev/null || [ -n "$(git status --porcelain)" ]; then
    TIMESTAMP=$(date +"%Y-%m-%d %H:%M:%S")
    git add -A
    git commit -m "autosave: ${TIMESTAMP} [skip ci]" > /dev/null 2>&1
    echo "💾 [Autosaved changes at ${TIMESTAMP}]"
  fi
done
