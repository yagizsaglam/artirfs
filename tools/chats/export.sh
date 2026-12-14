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
	title="$(python3 -c "import json,sys; d=json.load(open('$json')); print(d['info'].get('title','untitled').replace('/','-'))" 2>/dev/null || echo "untitled")"
	date="$(python3 -c "import json; d=json.load(open('$json')); import datetime; print(datetime.datetime.fromtimestamp(d['info'].get('time',{}).get('created',0)/1000).strftime('%Y-%m-%d'))" 2>/dev/null || date +%F)"
	out="$OUT_DIR/${date}-${title}.md"
	node "$REPO_DIR/tools/chats/convert.mjs" "$json" "$out"
done

echo "== secret scan"
if grep -rlE "BEGIN (OPENSSH|RSA|EC) PRIVATE KEY|ghp_[A-Za-z0-9]{20,}|github_pat_|sk-[A-Za-z0-9]{24}" "$OUT_DIR"; then
	echo "FAIL: secrets found - not committing"
	exit 1
fi
echo "scan clean"

echo "== done. review $OUT_DIR, then:"
echo "cd \"$REPO_DIR\" && git add docs/chats && git commit -m 'chats: publish session logs' && git push"
