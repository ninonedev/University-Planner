#!/usr/bin/env bash
set -euo pipefail

REPO="ninonedev/University-Planner"
APP_NAME="Uni Planner.app"
INSTALL_DIR="/Applications"
ASSET_URL="https://github.com/${REPO}/releases/latest/download/Uni-Planner-macOS.tar.gz"

echo "🎓 Installing Uni Planner..."

TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT

curl -fL --progress-bar "$ASSET_URL" -o "$TMP_DIR/Uni-Planner-macOS.tar.gz"
tar -xzf "$TMP_DIR/Uni-Planner-macOS.tar.gz" -C "$TMP_DIR"

osascript -e 'quit app "Uni Planner"' >/dev/null 2>&1 || true
sleep 1

rm -rf "${INSTALL_DIR}/${APP_NAME}"
mv "${TMP_DIR}/${APP_NAME}" "${INSTALL_DIR}/${APP_NAME}"
xattr -cr "${INSTALL_DIR}/${APP_NAME}"

echo "✅ Uni Planner installed to ${INSTALL_DIR}/${APP_NAME}"
open "${INSTALL_DIR}/${APP_NAME}"
