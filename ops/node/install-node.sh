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
OLLAMA_URL=http://127.0.0.1:11434
OLLAMA_MODEL=qwen3:14b
EOF
  echo "created $ENV_FILE — add TURNSTILE_SECRET_KEY, PUBLIC_TURNSTILE_SITE_KEY and RESEND_API_KEY by hand (R15: secrets never in the repo)"
fi

if ! grep -q "^BODY_SIZE_LIMIT=" "$ENV_FILE" 2>/dev/null; then
  echo "BODY_SIZE_LIMIT=26214400" >> "$ENV_FILE"
fi
if ! grep -q "^ARTIRFS_ARTIFACTS_DIR=" "$ENV_FILE" 2>/dev/null; then
  echo "ARTIRFS_ARTIFACTS_DIR=$DATA_DIR/artifacts" >> "$ENV_FILE"
fi
if ! grep -q "^OLLAMA_URL=" "$ENV_FILE" 2>/dev/null; then
  echo "OLLAMA_URL=http://127.0.0.1:11434" >> "$ENV_FILE"
fi
if ! grep -q "^OLLAMA_MODEL=" "$ENV_FILE" 2>/dev/null; then
  echo "OLLAMA_MODEL=qwen3:14b" >> "$ENV_FILE"
fi

if [ ! -f "$PEERS_FILE" ]; then
  echo "https://artirfs.com" > "$PEERS_FILE"
fi

if [ ! -f "$REPO_DIR/keys/node.key" ]; then
  echo "WARN: $REPO_DIR/keys/node.key missing — copy it from a trusted machine and re-run."
fi

set -a; . "$ENV_FILE"; set +a

cd "$REPO_DIR"
DB_URL="${ARTIRFS_DB_URL:-$DATA_DIR/artirfs.db}"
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

[Install]
WantedBy=multi-user.target
UNIT

cat > /etc/cron.d/artirfs-node <<'CRON'
SHELL=/bin/bash
PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
*/5 * * * * artirfsweb cd /home/artirfs/artirfs && pnpm --filter @artirfs/ledger ledger sync --peers "$(cat /etc/artirfs/peers)" >> /var/log/artirfs-sync.log 2>&1
0 * * * * artirfsweb cd /home/artirfs/artirfs && pnpm --filter @artirfs/ledger ledger heartbeat --name artirfs-vps --key keys/node.key >> /var/log/artirfs-heartbeat.log 2>&1
30 2 * * * artirfsweb cd /home/artirfs/artirfs && node packages/mind/src/cli.ts reflect --key keys/node.key >> /var/log/artirfs-mind.log 2>&1
30 3 * * 0 artirfsweb cd /home/artirfs/artirfs && node tools/sentinel/sentinel.mjs scan --record --key keys/node.key >> /var/log/artirfs-sentinel.log 2>&1
CRON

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

sudo -u "$RUN_USER" node packages/ledger/src/cli.js node-register --name "$NODE_NAME" --url "https://artirfs.com" --key keys/node.key || true

echo "artirfs node installed: $NODE_NAME"
echo "ledger public keys:"
sudo -u "$RUN_USER" node packages/ledger/src/cli.js public-keys
