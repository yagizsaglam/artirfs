# artirfs — Server Operations

*Built with DeepSeek with Yagiz*

Everything needed to rebuild the artirfs server from scratch. Transparent, like everything else.

## Server inventory

- Hostinger KVM 8 (32GB RAM, 8 vCPU AMD EPYC, 387GB NVMe) — Ubuntu 24.04.5
- IP: 201.58.232.123 · DNS: artirfs.com (A record)
- Services: ssh, ollama (Qwen3 14B), opencode (agent), artirfs-web (SvelteKit), caddy (HTTPS), fail2ban, unattended-upgrades, artirfs-backup.timer

## Users

| User | Role | sudo |
|---|---|---|
| root | admin, key-only login | — |
| artirfs | the agent (opencode + ollama jobs) | NOPASSWD (documented risk, see below) |
| artirfsweb | web app runtime (no shell, no sudo, NoNewPrivileges) | none |

## Files (copies in ops/server/)

- `/etc/systemd/system/artirfs-web.service` — web app (User=artirfsweb, EnvironmentFile=/etc/artirfs.env)
- `/etc/systemd/system/artirfs-backup.service` + `.timer` — nightly DB backup (03:00, 14-day rotation, /var/backups/artirfs)
- `/usr/local/sbin/artirfs-backup.sh` — sqlite3 .backup script
- `/etc/caddy/Caddyfile` — artirfs.com → localhost:3000, security headers, auto-HTTPS
- `/etc/artirfs.env` — PORT, ARTIRFS_DB_URL, BETTER_AUTH_SECRET, ARTIRFS_INVITE_SIGNUP_SECRET (root-only, 600, never committed)
- `/etc/systemd/system/ollama.service.d/override.conf` — OLLAMA_CONTEXT_LENGTH=32768, KEEP_ALIVE=30m, NUM_PARALLEL=1
- `/etc/ssh/sshd_config.d/00-hardening.conf` — PasswordAuthentication no, PermitRootLogin prohibit-password, MaxAuthTries 3
- `/etc/fail2ban/jail.d/sshd.local` — 3 tries → 1h ban
- `/etc/sudoers.d/artirfs` — artirfs ALL=(ALL) NOPASSWD:ALL

## Rebuild from scratch

1. Ubuntu 24.04 VPS, SSH key from Hostinger panel
2. `sudo apt update && sudo apt install -y git fail2ban unattended-upgrades ufw sqlite3`
3. 8GB swap: `fallocate -l 8G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile` + fstab
4. Users: `useradd -m -s /bin/bash -G sudo artirfs`, `useradd -r -s /usr/sbin/nologin -M artirfsweb`
5. SSH hardening: install `ops/server/00-hardening.conf` → `/etc/ssh/sshd_config.d/`, fix cloud-init override (50-cloud-init.conf), restart ssh
6. UFW: allow OpenSSH, 80/tcp, 443/tcp
7. fail2ban sshd jail, unattended-upgrades enable
8. Node 22 (NodeSource) + `npm i -g pnpm@12`
9. Ollama: `curl -fsSL https://ollama.com/install.sh | sh`, override.conf, then model from HuggingFace (registry.ollama.ai was unusable from this datacenter):
   `curl -L -o ~/models/Qwen3-14B-Q4_K_M.gguf https://huggingface.co/Qwen/Qwen3-14B-GGUF/resolve/main/Qwen3-14B-Q4_K_M.gguf` + Modelfile `FROM ...`
10. opencode agent: `curl -fsSL https://opencode.ai/install | bash`, config `~/.config/opencode/opencode.json` (ollama provider, permissions)
11. Repo: deploy key on GitHub (write), clone `~/artirfs`, `pnpm install && pnpm --filter web build`
12. `/etc/artirfs.env` with generated secrets, install all ops/server/ files, `systemctl enable --now artirfs-web caddy artirfs-backup.timer`
13. Caddy: apt repo from cloudsmith, Caddyfile, auto-HTTPS

## Known risks (documented, not hidden)

- `artirfs` user has passwordless sudo (needed for unattended agent work). Mitigation: web app runs as artirfsweb without any privileges; SSH keys only; fail2ban; the agent's deploy key is the repo's only write path.
- CPU-only inference: Qwen3 14B ≈ 3-6 tok/s. Accepted.
- No GPU, no Cloudflare yet (planned before public launch).

## Donated nodes (the flock — R43)

Any server can join as a donor node. Donor nodes do not overwrite the primary ledger; they mirror it and run signed work for artirfs.

### 1. Prepare a donor server

1. Install the same base packages (`git`, `node`, `pnpm`, `sqlite3`, `rsync`) and clone the repo into `/home/artirfs/artirfs`.
2. Create a node key on the donor:
   `node packages/ledger/src/cli.js keygen node`
   Keep `keys/node.key` private on that server. Print its public key:
   `node packages/ledger/src/cli.js key-public --key keys/node.key`
3. Register the donor on the coordinator (the creator runs this on the primary repo):
   `node packages/ledger/src/cli.js node-register --name friend-1 --url https://node.example.com --public-key <PUBLIC_KEY> --capabilities mirror,storage,compute --key keys/node.key`
4. Install the donor with the script:
   `ARTIRFS_NODE_NAME=friend-1 ARTIRFS_NODE_URL=https://node.example.com ARTIRFS_PEERS=https://artirfs.com ARTIRFS_COORDINATOR_URL=https://artirfs.com ARTIRFS_NODE_CAPABILITIES=mirror,storage,compute ARTIRFS_DONOR=1 bash ops/node/install-node.sh`
   The script installs a cron that syncs the public ledger every 5 minutes and polls for signed work every minute. Donor install does not write heartbeats or ledger entries itself.

### 2. What a donor can do

- **Mirror the ledger:** `node packages/ledger/src/cli.js sync --peers https://artirfs.com`, then `verify`. Registration/capabilities are visible in `node packages/ledger/src/cli.js node-list --json` and `GET /api/nodes`.
- **Mirror artifacts:** `node tools/node/worker.mjs --coordinator https://artirfs.com --mirror-blob <sha256> --blob-dir /var/lib/artirfs-artifacts` fetches the content-addressed blob and verifies SHA-256.
- **Run signed jobs:** `node tools/node/worker.mjs --coordinator https://artirfs.com --name friend-1 --key keys/node.key --interval 5000` claims pending jobs (`ping`, `echo`, `hash`, `detector.judge`, `mind.reflect`), runs them (Ollama for judge/reflect jobs), and returns a signed result. The coordinator checks the node's registered key before accepting a claim or result.

### 3. Local two-node proof

After building the web app (`pnpm --filter web build`), run:

`node tools/node/local-test.mjs`

It creates two temporary nodes, starts the built web server on a free local port with a migrated temporary SQLite database, and proves: node registration + capabilities, `/api/nodes`, a donor mirror of an artifact blob by SHA-256, a signed compute job (`echo`), rejection of an unregistered node, ledger sync/verify to the donor, and page/API smoke checks.

### 4. Honest limits today

- The primary web app, SQLite database, Qwen3 brain and teacher API are still single-host / centralized. Donor nodes currently provide mirroring, artifact storage and signed compute jobs; they do not host auth or run a replicated database yet.
- `ARTIRFS_NODE_ADMIN_KEY` (server env secret) or a teacher session is required to create/list node jobs; worker requests are authenticated with node Ed25519 signatures and a 5-minute clock window.
- Do not promise Bitcoin-style decentralization. The next steps are peer discovery, multi-node public read replicas, job duplication/quorum for critical decisions, and node-operator trust-point rewards.
