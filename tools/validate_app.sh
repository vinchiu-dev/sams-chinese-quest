#!/usr/bin/env bash
# Validate Sam's Chinese Quest index.html before ANY push.
#   1. extracts the <script type="text/babel"> block,
#   2. compiles it with @babel/core + preset-react (classic runtime, like the page),
#   3. renders the app in jsdom with the repo's real vocab.json / words-en.json and
#      fails if React throws or the "Loading" placeholder never goes away,
#   4. checks the two fixes that must never be lost (see UPDATING.md in the repo).
#
# Usage: bash validate_app.sh <repo_dir>
set -euo pipefail
REPO="$(cd "${1:?usage: validate_app.sh <repo_dir>}" && pwd)"
HERE="$(cd "$(dirname "$0")" && pwd)"
TOOLS="${TMPDIR:-/tmp}/sams-quest-validate"
mkdir -p "$TOOLS"
if [ ! -d "$TOOLS/node_modules/jsdom" ]; then
  (cd "$TOOLS" && npm init -y >/dev/null 2>&1 && npm i --silent @babel/core @babel/preset-react jsdom react@18 react-dom@18 >/dev/null)
fi

# --- guard rails from UPDATING.md
if grep -q 'type="text/babel"[^>]*data-type="script"' "$REPO/index.html"; then
  echo "FAIL: babel script tag has data-type=\"script\" (stops Babel output from running)"; exit 1; fi
grep -q "mountApp" "$REPO/index.html" || { echo "FAIL: mountApp() retry wrapper is missing"; exit 1; }

NODE_PATH="$TOOLS/node_modules" node "$HERE/validate_app.js" "$REPO"
