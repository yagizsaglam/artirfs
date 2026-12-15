#!/bin/bash
set -euo pipefail

# Deploy artirfs to a node — run from the Mac (or any machine with SSH access).
# usage: ./deploy-node.sh [ssh-host]   (default: artirfs)

HOST="${1:-artirfs}"
REPO_ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
NODE_URL="https://artirfs.com"
REPO_DIR="/home/artirfs/artirfs"

echo "syncing the witness ledger from $NODE_URL (local mirror only) ..."
(cd "$REPO_ROOT" && pnpm --filter @artirfs/ledger ledger sync --peers "$NODE_URL" || true)

echo "syncing repo to $HOST:$REPO_DIR ..."
rsync -az --delete \
  --exclude node_modules \
  --exclude keys \
  --exclude build \
  --exclude .svelte-kit \
  --exclude data \
  --exclude .env \
  --exclude docs/witness \
  "$REPO_ROOT/" "$HOST:$REPO_DIR/"

echo "installing on $HOST ..."
ssh "$HOST" "ARTIRFS_NODE_NAME=\${ARTIRFS_NODE_NAME:-artirfs-vps} bash $REPO_DIR/ops/node/install-node.sh"

echo "done. verify: $NODE_URL/healthz"
