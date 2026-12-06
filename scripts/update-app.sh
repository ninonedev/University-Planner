#!/usr/bin/env bash
set -euo pipefail

# 1. Detach any lingering Uni Planner DMG volumes that block builds
for vol in /Volumes/"Uni Planner"*; do
  [ -e "$vol" ] && hdiutil detach "$vol" -force >/dev/null 2>&1 || true
done

# 2. Build static Next.js frontend and macOS .app bundle only (skips bundle_dmg.sh)
npm run build
npx tauri build --bundles app

# 3. Close running instance cleanly
osascript -e 'quit app "Uni Planner"' >/dev/null 2>&1 || true
sleep 1

# 4. Update /Applications/Uni Planner.app in-place (preserves bundle identity & Dock entry)
mkdir -p "/Applications/Uni Planner.app"
rsync -a --delete "src-tauri/target/release/bundle/macos/Uni Planner.app/" "/Applications/Uni Planner.app/"
xattr -cr "/Applications/Uni Planner.app"
codesign --force --deep --sign - "/Applications/Uni Planner.app"

# 5. Relaunch updated standalone app
open "/Applications/Uni Planner.app"
echo "✅ Uni Planner updated in-place and launched."
