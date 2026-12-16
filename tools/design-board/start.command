#!/bin/bash
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
PORT="${ARTIRFS_BOARD_PORT:-8787}"
cd "$DIR"
if ! curl -fsS "http://127.0.0.1:$PORT/" >/dev/null 2>&1; then
  nohup python3 -m http.server "$PORT" --bind 127.0.0.1 >/tmp/artirfs-design-board-server.log 2>&1 &
  sleep 1
fi
open "http://127.0.0.1:$PORT/"
