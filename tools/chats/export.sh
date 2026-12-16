#!/bin/bash
# Publish all opencode sessions as public chat logs.
# Built with DeepSeek with Yagiz
set -euo pipefail

REPO_DIR="$(cd "$(dirname "$0")/../.." && pwd)"
OPENCODE="${OPENCODE_BIN:-$HOME/.opencode/bin/opencode}"
OUT_DIR="$REPO_DIR/docs/chats"
TMP="$(mktemp -d)"

mkdir -p "$OUT_DIR"

"$OPENCODE" session list 2>/dev/null | tail -n +3 | while read -r id rest; do
	[ -n "$id" ] || continue
	json="$TMP/$id.json"
	"$OPENCODE" export "$id" > "$json" 2>/dev/null || { echo "export failed: $id"; continue; }
	slug="$(python3 - "$json" <<'PY'
import datetime, json, re, sys
d = json.load(open(sys.argv[1]))
info = d.get("info", {})
title = re.sub(r"[^a-z0-9]+", "-", str(info.get("title", "untitled")).lower()).strip("-") or "untitled"
date = datetime.datetime.fromtimestamp(info.get("time", {}).get("created", 0) / 1000).strftime("%Y-%m-%d")
print(f"{date}-{title[:80]}")
PY
)" || slug="$(date +%F)-untitled"
	out="$OUT_DIR/${slug}.md"
	if [ -f "$out" ] && ! grep -q "Session: \`$id\`" "$out"; then
		out="$OUT_DIR/${slug}-${id: -6}.md"
	fi
	node "$REPO_DIR/tools/chats/convert.mjs" "$json" "$out"
done

echo "== secret scan"
if grep -rlE -- "-----BEGIN [A-Z ]*PRIVATE KEY-----|ghp_[A-Za-z0-9]{20,}|gho_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|sk-[A-Za-z0-9_-]{24,}|re_[A-Za-z0-9_]{24,}|AKIA[0-9A-Z]{16}|eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}" "$OUT_DIR"; then
	echo "FAIL: secrets found - not committing"
	exit 1
fi
echo "scan clean"

echo "== done. review $OUT_DIR, then:"
echo "cd \"$REPO_DIR\" && git add docs/chats && git commit -m 'chats: publish session logs' && git push"
