#!/usr/bin/env bash
set -e

FEATURE_NAME="${1:-feature-checkpoint}"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
BACKUP_BRANCH="backup/${TIMESTAMP}_${FEATURE_NAME}"

echo "🔍 [1/3] Verifying current build status..."
if ! npx next build; then
  echo "❌ Build check failed! You are trying to backup a broken build. Fix compile errors first."
  exit 1
fi

echo "📦 [2/3] Staging all files and committing..."
git add -A
git commit -m "checkpoint(${FEATURE_NAME}): verified stable state at ${TIMESTAMP}" || echo "Nothing new to commit, using current HEAD."

echo "🛡️  [3/3] Creating safety branch: ${BACKUP_BRANCH}..."
git branch "${BACKUP_BRANCH}"

echo ""
echo "================================================================"
echo "✅ BACKUP SECURED: ${BACKUP_BRANCH}"
echo ""
echo "👉 If anything breaks, instantly revert to this exact point:"
echo "   git reset --hard ${BACKUP_BRANCH}"
echo "================================================================"
