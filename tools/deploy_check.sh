#!/usr/bin/env bash
# Wait for GitHub Pages to serve a commit. Never tell Vin something is live until
# this prints LIVE.
#
# Usage: bash deploy_check.sh <commit_sha> [file_to_spot_check, default index.html]
#
# Primary check: the live Pages copy of <file> is byte-identical to the file at
# <commit_sha>. Bonus: if the GitHub Actions API is reachable (a GitHub connection
# or GH_TOKEN), it also reports the "pages build and deployment" run status, which
# explains failures (e.g. a cancelled build).
set -uo pipefail
SHA="${1:?usage: deploy_check.sh <commit_sha> [file]}"
FILE="${2:-index.html}"
SHA1() { if command -v sha1sum >/dev/null; then sha1sum; else shasum -a 1; fi; }
API="https://api.github.com/repos/vinchiu-dev/sams-chinese-quest"
AUTH=(); [ -n "${GH_TOKEN:-}" ] && AUTH=(-H "Authorization: Bearer $GH_TOKEN")
WANT=$(curl -sf "https://raw.githubusercontent.com/vinchiu-dev/sams-chinese-quest/$SHA/$FILE" | SHA1 | cut -c1-12)
for i in $(seq 1 24); do
  GOT=$(curl -sf --max-time 10 "https://vinchiu-dev.github.io/sams-chinese-quest/$FILE?t=$(date +%s%N)" | SHA1 | cut -c1-12)
  RUN=$(curl -s --max-time 10 "${AUTH[@]}" -H "Accept: application/vnd.github+json" "$API/actions/runs?head_sha=$SHA&per_page=5" | python3 -c '
import json,sys
try:
  d=json.load(sys.stdin); r=[x for x in d.get("workflow_runs",[]) if "pages" in (x.get("name") or "").lower()]
  print((r[0]["status"]+":"+str(r[0]["conclusion"])) if r else ("api-unavailable" if "message" in d else "no-run-yet"))
except Exception: print("api-unavailable")')
  if [ "$GOT" = "da39a3ee5e6b" ] && [ "$RUN" = "api-unavailable" ]; then
    echo "CANNOT VERIFY from this sandbox: github.io and the Actions API are both unreachable here."
    echo "Verify another way: fetch https://vinchiu-dev.github.io/sams-chinese-quest/$FILE (look for your change),"
    echo "or open the repo's Actions tab in a browser. Do not say it's live until one of these confirms it."
    exit 2
  fi
  echo "[$i] build=$RUN live-matches-commit=$([ "$GOT" = "$WANT" ] && echo yes || echo no)"
  if [ "$GOT" = "$WANT" ]; then echo "LIVE: $FILE on vinchiu-dev.github.io matches ${SHA:0:7}"; exit 0; fi
  case "$RUN" in completed:failure|completed:cancelled)
    echo "NOT LIVE: Pages build $RUN. A later push to main cancels earlier builds; push again or check Actions."; exit 1;; esac
  sleep 10
done
echo "NOT LIVE after ~4 min. Check github.com/vinchiu-dev/sams-chinese-quest/actions before saying it's done."
exit 1
