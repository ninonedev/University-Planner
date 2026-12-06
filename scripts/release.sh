#!/usr/bin/env bash
set -euo pipefail

VERSION="${1:-}"
if [ -z "$VERSION" ]; then
  echo "Usage: npm run release -- <version>   (example: npm run release -- 1.0.1)"
  exit 1
fi

node -e '
const fs = require("fs");
const v = process.argv[1];
for (const file of ["package.json", "src-tauri/tauri.conf.json"]) {
  const d = JSON.parse(fs.readFileSync(file, "utf8"));
  d.version = v;
  fs.writeFileSync(file, JSON.stringify(d, null, 2) + "\n");
}
let cask = fs.readFileSync("Casks/uni-planner.rb", "utf8");
cask = cask.replace(/version "[^"]+"/, `version "${v}"`).replace(/sha256 "[^"]+"/, "sha256 :no_check");
fs.writeFileSync("Casks/uni-planner.rb", cask);
' "$VERSION"

git add package.json src-tauri/tauri.conf.json Casks/uni-planner.rb
git commit -m "Release v${VERSION}"
git push origin HEAD:main
git tag -f "v${VERSION}"
git push -f origin "v${VERSION}"

TMP_TAP=$(mktemp -d)
git clone https://github.com/ninonedev/homebrew-tap.git "$TMP_TAP"
mkdir -p "$TMP_TAP/Casks"
cp Casks/uni-planner.rb "$TMP_TAP/Casks/uni-planner.rb"
(cd "$TMP_TAP" && git add Casks/uni-planner.rb && (git diff --cached --quiet || git commit -m "Update uni-planner to v${VERSION}") && git push origin main)
rm -rf "$TMP_TAP"

echo "🚀 Release v${VERSION} pushed! GitHub Actions is building the macOS app now."
