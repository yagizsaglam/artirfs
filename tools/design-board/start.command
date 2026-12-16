#!/bin/bash
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
PORT="${ARTIRFS_BOARD_PORT:-8787}"
cd "$DIR"
if ! curl -fsS "http://127.0.0.1:$PORT/api/status" >/dev/null 2>&1; then
  if curl -fsS "http://127.0.0.1:$PORT/" >/dev/null 2>&1; then
    oldpid="$(lsof -ti tcp:"$PORT" 2>/dev/null | head -1 || true)"
    if [ -n "$oldpid" ]; then kill "$oldpid" 2>/dev/null || true; sleep 0.4; fi
  fi
  nohup node "$DIR/server.mjs" --refresh >/tmp/artirfs-design-board-server.log 2>&1 &
  for _ in 1 2 3 4 5 6 7 8 9 10; do
    if curl -fsS "http://127.0.0.1:$PORT/api/status" >/dev/null 2>&1; then break; fi
    sleep 0.3
  done
fi
# always ask the board server for the newest live screenshots on every open
curl -fsS -X POST "http://127.0.0.1:$PORT/api/refresh" -H 'content-type: application/json' --data '{}' >/dev/null 2>&1 || true
open "http://127.0.0.1:$PORT/"
