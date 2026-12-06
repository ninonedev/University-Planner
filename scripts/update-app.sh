#!/usr/bin/env bash
set -euo pipefail

CERT_NAME="Uni Planner Local Dev"

# 1. Ensure a persistent local code-signing identity exists so macOS remembers folder permissions across updates
if ! security find-identity -v -p codesigning | grep -q "$CERT_NAME"; then
  TMP_DIR=$(mktemp -d)
  cat << 'CERTCFG' > "$TMP_DIR/cert.cfg"
[ req ]
default_bits       = 2048
distinguished_name = req_distinguished_name
x509_extensions    = codesign_ext
prompt             = no

[ req_distinguished_name ]
CN = Uni Planner Local Dev

[ codesign_ext ]
basicConstraints = CA:FALSE
keyUsage         = critical, digitalSignature
extendedKeyUsage = critical, codeSigning
CERTCFG
  openssl req -x509 -newkey rsa:2048 -nodes -keyout "$TMP_DIR/key.pem" -out "$TMP_DIR/cert.pem" -days 3650 -config "$TMP_DIR/cert.cfg" >/dev/null 2>&1
  (openssl pkcs12 -export -legacy -out "$TMP_DIR/cert.p12" -inkey "$TMP_DIR/key.pem" -in "$TMP_DIR/cert.pem" -passout pass:uniplanner 2>/dev/null || \
   openssl pkcs12 -export -out "$TMP_DIR/cert.p12" -inkey "$TMP_DIR/key.pem" -in "$TMP_DIR/cert.pem" -passout pass:uniplanner) >/dev/null 2>&1
  security import "$TMP_DIR/cert.p12" -k ~/Library/Keychains/login.keychain-db -P uniplanner -T /usr/bin/codesign >/dev/null 2>&1
  rm -rf "$TMP_DIR"
fi

# 2. Detach any lingering Uni Planner DMG volumes that block builds
for vol in /Volumes/"Uni Planner"*; do
  [ -e "$vol" ] && hdiutil detach "$vol" -force >/dev/null 2>&1 || true
done

# 3. Build static Next.js frontend and macOS .app bundle only (skips bundle_dmg.sh)
npm run build
npx tauri build --bundles app

# 4. Close running instance cleanly
osascript -e 'quit app "Uni Planner"' >/dev/null 2>&1 || true
sleep 1

# 5. Update /Applications/Uni Planner.app in-place and sign with persistent identity
mkdir -p "/Applications/Uni Planner.app"
rsync -a --delete "src-tauri/target/release/bundle/macos/Uni Planner.app/" "/Applications/Uni Planner.app/"
xattr -cr "/Applications/Uni Planner.app"

if security find-identity -v -p codesigning | grep -q "$CERT_NAME"; then
  codesign --force --deep --sign "$CERT_NAME" "/Applications/Uni Planner.app"
else
  codesign --force --deep --sign - "/Applications/Uni Planner.app"
fi

# 6. Relaunch updated standalone app
open "/Applications/Uni Planner.app"
echo "✅ Uni Planner updated in-place and launched."
