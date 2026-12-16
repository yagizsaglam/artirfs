#!/bin/bash
set -euo pipefail

# artirfs node installer — run ON the server, as root.
# Idempotent: safe to re-run after every deploy.
#
# Matches the real artirfs-vps layout:
#   repo:     /home/artirfs/artirfs (user artirfsweb)
#   service:  artirfs-web — node apps/web/build, env from /etc/artirfs.env
#   db:       /var/lib/artirfs-web/artirfs.db
#   ledger:   docs/witness/ledger.json inside the repo — node-authoritative,
#             deploys never overwrite it (docs/witness excluded from rsync)

REPO_DIR="/home/artirfs/artirfs"
ENV_FILE="/etc/artirfs.env"
PEERS_FILE="/etc/artirfs/peers"
DATA_DIR="/var/lib/artirfs-web"
BACKUP_DIR="/var/backups/artirfs"
RUN_USER="artirfsweb"
NODE_NAME="${ARTIRFS_NODE_NAME:-artirfs-vps}"
NODE_URL="${ARTIRFS_NODE_URL:-https://artirfs.com}"
PEERS="${ARTIRFS_PEERS:-https://artirfs.com}"
CAPABILITIES="${ARTIRFS_NODE_CAPABILITIES:-mirror,storage,compute}"
COORDINATOR_URL="${ARTIRFS_COORDINATOR_URL:-https://artirfs.com}"
DONOR="${ARTIRFS_DONOR:-0}"
NODE_KEY="${ARTIRFS_NODE_KEY:-$REPO_DIR/keys/node.key}"

if [ "$(id -u)" -ne 0 ]; then echo "run as root"; exit 1; fi

export DEBIAN_FRONTEND=noninteractive
for bin in node git sqlite3 curl rsync; do
  if ! command -v "$bin" >/dev/null 2>&1; then
    apt-get update -qq
    apt-get install -y -qq "$bin" >/dev/null
  fi
done
if ! command -v make >/dev/null 2>&1; then
  apt-get install -y -qq build-essential python3 make g++ >/dev/null
fi

if ! command -v pnpm >/dev/null 2>&1; then
  corepack enable 2>/dev/null || npm install -g pnpm@12
fi

id -u "$RUN_USER" >/dev/null 2>&1 || useradd -m "$RUN_USER"
mkdir -p "/home/$RUN_USER" "$DATA_DIR" "$DATA_DIR/artifacts" "$BACKUP_DIR" "$(dirname "$ENV_FILE")" "$(dirname "$PEERS_FILE")"
chown -R "$RUN_USER":"$RUN_USER" "/home/$RUN_USER" "$DATA_DIR" "$BACKUP_DIR" "$REPO_DIR"

if [ ! -f "$ENV_FILE" ]; then
  umask 077
  cat > "$ENV_FILE" <<EOF
PORT=3000
HOST=127.0.0.1
BODY_SIZE_LIMIT=26214400
BETTER_AUTH_SECRET=$(openssl rand -hex 32)
BETTER_AUTH_URL=https://artirfs.com
ARTIRFS_DB_URL=$DATA_DIR/artirfs.db
ARTIRFS_DOCS_DIR=$REPO_DIR/docs/witness
ARTIRFS_ARTIFACTS_DIR=$DATA_DIR/artifacts
ARTIRFS_NODE_NAME=$NODE_NAME
ARTIRFS_NODE_URL=$NODE_URL
ARTIRFS_NODE_CAPABILITIES=$CAPABILITIES
ARTIRFS_COORDINATOR_URL=$COORDINATOR_URL
ARTIRFS_NODE_KEY=$NODE_KEY
ARTIRFS_DONOR=$DONOR
EOF
  echo "created $ENV_FILE — add TURNSTILE_SECRET_KEY, PUBLIC_TURNSTILE_SITE_KEY and RESEND_API_KEY by hand (R15: secrets never in the repo)"
fi

if ! grep -q "^BODY_SIZE_LIMIT=" "$ENV_FILE" 2>/dev/null; then
  echo "BODY_SIZE_LIMIT=26214400" >> "$ENV_FILE"
fi
if ! grep -q "^ARTIRFS_ARTIFACTS_DIR=" "$ENV_FILE" 2>/dev/null; then
  echo "ARTIRFS_ARTIFACTS_DIR=$DATA_DIR/artifacts" >> "$ENV_FILE"
fi

for line in \
  "ARTIRFS_NODE_URL=$NODE_URL" \
  "ARTIRFS_NODE_CAPABILITIES=$CAPABILITIES" \
  "ARTIRFS_COORDINATOR_URL=$COORDINATOR_URL" \
  "ARTIRFS_NODE_KEY=$NODE_KEY" \
  "ARTIRFS_DONOR=$DONOR"; do
  key="${line%%=*}"
  if ! grep -q "^$key=" "$ENV_FILE" 2>/dev/null; then
    echo "$line" >> "$ENV_FILE"
  fi
done

if [ ! -f "$PEERS_FILE" ]; then
  echo "$PEERS" > "$PEERS_FILE"
fi

if [ ! -f "$NODE_KEY" ]; then
  echo "WARN: node key missing at $NODE_KEY — create one with: node packages/ledger/src/cli.js keygen node"
fi

set -a; . "$ENV_FILE"; set +a

cd "$REPO_DIR"
DB_URL="${ARTIRFS_DB_URL:-$DATA_DIR/artirfs.db}"
if [ -x "$REPO_DIR/ops/server/setup-territory-disk.sh" ]; then
  bash "$REPO_DIR/ops/server/setup-territory-disk.sh" || echo "WARN: territory disk quota setup failed"
fi
if ! sudo -u "$RUN_USER" env ARTIRFS_DB_URL="$DB_URL" pnpm install --frozen-lockfile; then
  sudo -u "$RUN_USER" env ARTIRFS_DB_URL="$DB_URL" pnpm install
fi
sudo -u "$RUN_USER" env ARTIRFS_DB_URL="$DB_URL" \
  pnpm --filter @artirfs/db db:migrate
sudo -u "$RUN_USER" env ARTIRFS_DB_URL="$DB_URL" \
  PUBLIC_TURNSTILE_SITE_KEY="${PUBLIC_TURNSTILE_SITE_KEY:-}" \
  pnpm --filter web build

cat > /etc/systemd/system/artirfs-web.service <<'UNIT'
[Unit]
Description=artirfs web
After=network.target

[Service]
User=artirfsweb
Group=artirfsweb
WorkingDirectory=/home/artirfs/artirfs/apps/web
EnvironmentFile=/etc/artirfs.env
ExecStart=/usr/bin/node build
Restart=always
RestartSec=5
NoNewPrivileges=true
PrivateTmp=true
PrivateDevices=true
ProtectSystem=strict
ProtectHome=read-only
ReadWritePaths=/var/lib/artirfs-web
ProtectKernelTunables=true
ProtectKernelModules=true
ProtectKernelLogs=true
ProtectControlGroups=true
ProtectClock=true
ProtectHostname=true
RestrictNamespaces=true
RestrictRealtime=true
RestrictSUIDSGID=true
LockPersonality=true
UMask=0077
CapabilityBoundingSet=
AmbientCapabilities=
SystemCallArchitectures=native
SystemCallFilter=@system-service
SystemCallErrorNumber=EPERM
RestrictAddressFamilies=AF_UNIX AF_INET AF_INET6 AF_NETLINK
ProtectProc=invisible
ProcSubset=pid
MemoryHigh=192M
MemoryMax=256M
TasksMax=128
CPUQuota=100%
LimitNOFILE=4096

[Install]
WantedBy=multi-user.target
UNIT

if [ "$DONOR" = "1" ]; then
cat > /etc/cron.d/artirfs-node <<CRON
SHELL=/bin/bash
PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
*/5 * * * * artirfsweb cd $REPO_DIR && pnpm --filter @artirfs/ledger ledger sync --peers "\$(cat $PEERS_FILE)" >> /var/log/artirfs-sync.log 2>&1
* * * * * artirfsweb cd $REPO_DIR && node tools/node/worker.mjs --once --coordinator "$COORDINATOR_URL" --name "$NODE_NAME" --key "$NODE_KEY" >> /var/log/artirfs-worker.log 2>&1
CRON
else
cat > /etc/cron.d/artirfs-node <<CRON
SHELL=/bin/bash
PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
*/5 * * * * artirfsweb cd $REPO_DIR && pnpm --filter @artirfs/ledger ledger sync --peers "\$(cat $PEERS_FILE)" >> /var/log/artirfs-sync.log 2>&1
0 * * * * artirfsweb cd $REPO_DIR && pnpm --filter @artirfs/ledger ledger heartbeat --name "$NODE_NAME" --key "$NODE_KEY" >> /var/log/artirfs-heartbeat.log 2>&1
30 2 * * * artirfsweb cd $REPO_DIR && node packages/mind/src/cli.ts reflect --key "$NODE_KEY" >> /var/log/artirfs-mind.log 2>&1
30 3 * * 0 artirfsweb cd $REPO_DIR && node tools/sentinel/sentinel.mjs scan --record --key "$NODE_KEY" >> /var/log/artirfs-sentinel.log 2>&1
CRON
fi
chmod 644 /etc/cron.d/artirfs-node

cat > /usr/local/sbin/artirfs-backup.sh <<'BACKUP'
#!/bin/bash
set -e
BACKUP_DIR=/var/backups/artirfs
mkdir -p "$BACKUP_DIR"
sqlite3 /var/lib/artirfs-web/artirfs.db ".backup \"$BACKUP_DIR/db-$(date +%Y%m%d).db\""
find "$BACKUP_DIR" -name "db-*.db" -mtime +14 -delete
chmod 600 "$BACKUP_DIR"/db-*.db
BACKUP
chmod 700 /usr/local/sbin/artirfs-backup.sh

cat > /etc/systemd/system/artirfs-backup.service <<'UNIT'
[Unit]
Description=artirfs nightly db backup

[Service]
Type=oneshot
ExecStart=/usr/local/sbin/artirfs-backup.sh
UNIT

cat > /etc/systemd/system/artirfs-backup.timer <<'UNIT'
[Unit]
Description=artirfs backup timer

[Timer]
OnCalendar=*-*-* 03:00:00
Persistent=true

[Install]
WantedBy=timers.target
UNIT

systemctl daemon-reload
systemctl enable --now artirfs-backup.timer
systemctl enable artirfs-web
systemctl restart artirfs-web

if [ "$DONOR" = "1" ]; then
  echo "artirfs donor node installed: $NODE_NAME"
  if [ -f "$NODE_KEY" ]; then
    PUBLIC_KEY="$(sudo -u "$RUN_USER" node packages/ledger/src/cli.js key-public --key "$NODE_KEY")"
    echo "public key: $PUBLIC_KEY"
    echo "On the coordinator, register this donor with:"
    echo "  node packages/ledger/src/cli.js node-register --name $NODE_NAME --url $NODE_URL --public-key $PUBLIC_KEY --capabilities $CAPABILITIES --key keys/node.key"
  fi
  echo "then run the worker: ARTIRFS_COORDINATOR_URL=$COORDINATOR_URL ARTIRFS_NODE_NAME=$NODE_NAME ARTIRFS_NODE_KEY=$NODE_KEY node $REPO_DIR/tools/node/worker.mjs --once"
else
  sudo -u "$RUN_USER" node packages/ledger/src/cli.js node-register --name "$NODE_NAME" --url "$NODE_URL" --capabilities "$CAPABILITIES" --key "$NODE_KEY" || true
  echo "artirfs node installed: $NODE_NAME ($NODE_URL) capabilities $CAPABILITIES"
fi
echo "ledger public keys:"
sudo -u "$RUN_USER" node packages/ledger/src/cli.js public-keys
