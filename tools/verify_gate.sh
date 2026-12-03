#!/usr/bin/env bash
# Game-Lab-6 Multi-Agent Automated Verification Gate
# Usage:
#   bash tools/verify_gate.sh          # Standard gate (syntax + iron laws + 24-run AI soak)
#   bash tools/verify_gate.sh --full   # Release gate (syntax + iron laws + 144-run full soak)
#   bash tools/verify_gate.sh --fast   # Fast syntax + iron laws only (skip AI soak)

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

NODE_BIN="/opt/homebrew/bin/node"
if [[ ! -x "$NODE_BIN" ]]; then
  NODE_BIN="$(command -v node)"
fi

MODE="standard"
RUNS=24
for arg in "$@"; do
  case "$arg" in
    --full) MODE="full"; RUNS=144 ;;
    --fast) MODE="fast"; RUNS=0 ;;
    --runs=*) RUNS="${arg#*=}" ;;
  esac
done

echo "=== [GATE 1/3] JavaScript Syntax Check ==="
for f in js/*.js tools/*.js; do
  [[ -f "$f" ]] || continue
  "$NODE_BIN" --check "$f" || { echo "❌ Syntax error in $f"; exit 1; }
done
echo "✅ All JS modules passed syntax check."

echo "=== [GATE 2/3] AGENTS.md Deprecated v3.x Pattern Check ==="
if grep -rn "recoilIdx" js/ >/dev/null 2>&1; then
  echo "❌ Deprecated v3.x pattern 'recoilIdx' detected in js/!"
  grep -rn "recoilIdx" js/
  exit 1
fi
if grep -rnE 'id="(inspector-bar|synergy-summary|tutorial-bubble|odds-badge)"' index.html >/dev/null 2>&1; then
  echo "❌ Deprecated v3.x HUD DOM element detected in index.html!"
  grep -rnE 'id="(inspector-bar|synergy-summary|tutorial-bubble|odds-badge)"' index.html
  exit 1
fi
echo "✅ No deprecated v3.x patterns detected."

if [[ "$RUNS" -le 0 ]]; then
  echo "⚡ Fast mode: skipping AI soak test."
  echo "🎉 VERIFY GATE PASSED (FAST)."
  exit 0
fi

echo "=== [GATE 3/3] AI Playtest Soak Test ($RUNS runs, mode=$MODE) ==="
"$NODE_BIN" tools/ai_playtest_harness.js --runs="$RUNS" --fresh --report-every="$RUNS"

BUGS_FILE="$ROOT_DIR/playtest_logs/bugs.jsonl"
if [[ -f "$BUGS_FILE" ]]; then
  CRIT_COUNT=$("$NODE_BIN" -e '
    const fs = require("fs");
    const lines = fs.readFileSync(process.argv[1], "utf8").trim().split("\n").filter(Boolean);
    const crits = lines.map(l => JSON.parse(l)).filter(b => b.severity === "critical");
    console.log(crits.length);
  ' "$BUGS_FILE")
  if [[ "$CRIT_COUNT" -gt 0 ]]; then
    echo "❌ GATE FAILED: Detected $CRIT_COUNT CRITICAL bug(s) in $BUGS_FILE!"
    head -n 5 "$BUGS_FILE"
    exit 1
  fi
fi

echo "✅ Zero critical bugs detected across $RUNS AI matches."
echo "📄 Diagnostic report: playtest_logs/latest_report.md"
echo "🎉 VERIFY GATE PASSED!"
