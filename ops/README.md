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
