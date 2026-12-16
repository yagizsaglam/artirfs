#!/bin/bash
set -euo pipefail

# Deploy artirfs to a node — run from the Mac (or any machine with SSH access).
# usage: ./deploy-node.sh [ssh-host]   (default: artirfs)

HOST="${1:-${ARTIRFS_DEPLOY_HOST:-artirfs}}"
REPO_ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
NODE_URL="${ARTIRFS_NODE_URL:-https://artirfs.com}"
PEERS="${ARTIRFS_PEERS:-https://artirfs.com}"
COORDINATOR_URL="${ARTIRFS_COORDINATOR_URL:-https://artirfs.com}"
NODE_NAME="${ARTIRFS_NODE_NAME:-artirfs-vps}"
CAPABILITIES="${ARTIRFS_NODE_CAPABILITIES:-mirror,storage,compute}"
DONOR="${ARTIRFS_DONOR:-0}"
REPO_DIR="/home/artirfs/artirfs"

echo "syncing the witness ledger from $PEERS (local mirror only) ..."
(cd "$REPO_ROOT" && pnpm --filter @artirfs/ledger ledger sync --peers "$PEERS" || true)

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
ssh "$HOST" "ARTIRFS_NODE_NAME='$NODE_NAME' ARTIRFS_NODE_URL='$NODE_URL' ARTIRFS_PEERS='$PEERS' ARTIRFS_COORDINATOR_URL='$COORDINATOR_URL' ARTIRFS_NODE_CAPABILITIES='$CAPABILITIES' ARTIRFS_DONOR='$DONOR' bash $REPO_DIR/ops/node/install-node.sh"

echo "done. verify: $NODE_URL/healthz"
