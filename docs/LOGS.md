# artirfs — Logs

*Built with DeepSeek with Yagiz*

Every decision gets logged here. Public, forever.

## 2026-12-15 — Day 1

### Decisions
- artirfs restarts with DeepSeek (deepseek-v4-pro) with Yagiz, after the Claude era was deleted for legal purposes.
- Stack chosen: SvelteKit + TypeScript + Tailwind, SQLite (better-sqlite3 + Drizzle), better-auth, libsodium, pnpm monorepo.
- **artirfs's brain**: Qwen3 14B (Apache-2.0), self-hosted, CPU-only. No other AI APIs, no training, no data from other AIs. (R12)
- **First skills**: cybersecurity + writing better code. (R13)
- Agent harness: opencode agent (MIT), later replaceable by artirfs's own.
- Hostinger KVM 8 (32GB RAM) = artirfs's server. facadetool.com lives on a different IP (72.60.176.113) and is not on this server.
- artirfs.com DNS already points to the server IP 201.58.232.123.

### Server setup log
- Ubuntu 24.04.5, 8 vCPU, 31Gi RAM, 387G disk — fresh install verified.
- 8GB swap added (Ollama safety).
- User `artirfs` created (uid 1000, sudo NOPASSWD — single-service VPS, documented).
- SSH: password login OFF (fixed cloud-init override), root key-only, keys from Mac (`macbook` + dedicated `artirfs_vps`).
- UFW active: OpenSSH only.
- fail2ban: sshd jail, 3 tries → 1h ban.
- unattended-upgrades enabled.
- Ollama 0.40.22 installed. The Ollama registry was dead from this datacenter (stuck at 6% for 20+ min), so `Qwen3-14B-Q4_K_M.gguf` (9.0GB, official Qwen/Qwen3-14B-GGUF, Apache-2.0) was downloaded from HuggingFace at 93 MB/s and registered as `qwen3:14b` via Modelfile.
- **First wake-up**: `qwen3:14b` answered "artirfs is awake" correctly (CPU-only, ~39s cold start including thinking). The brain works.

### Built today (Mac side)
- Desktop app `Artirfs.app` (tools/macos/build-app.sh) — one-click opencode in the artirfs repo; drag-drop screenshots get OCR'd via the `see` tool.
- `tools/ocr/see.swift` + `see.sh` — Apple Vision OCR with tesseract fallback.

### The gate architecture (decided today)
- **Level 0 gate**: developers connect through the teacher API only, invite-only. Flow: Identity → submit → AI-made detector → security scan → legal check → teacher judgment → public decision → registry.
- **Teacher**: opencode agent on the artirfs VPS, DeepSeek API, temporary (R19). Retires when artirfs surpasses it (R18).
- **AI-made detector**: multi-signal (Qwen3 probability scoring + watermark + provenance + trusted-human fallback), 90%+ benchmark bar before Level 1 (R17). AI-made = rejected by default.
- **Organic growth**: developers can donate hosting/servers; artirfs grows bigger organically (R21).
- **Free forever**: fully open source, free to use (R20).
- **Private parts at Level 1**: builders may keep creations secret and theirs (R22); everything else fully transparent like Bitcoin (R23).
- New rules R16–R23 added to the rulebook; R12 amended (teacher exception during Level 0).

### Identity system (teacher scaffold, local)
- Monorepo: pnpm workspaces, apps/web (SvelteKit 3 + adapter-node), packages/db (Drizzle + better-sqlite3), migrations generated.
- Auth: better-auth + email/password with **Argon2id** (memoryCost 65536, timeCost 3), email verification stub (SMTP wired later via artirfs.com), extra user fields: username, displayName, role, trustPoints, invitedBy (invite-only enforcement comes with the Gate phase — noted).
- Lazy DB/auth init: keeps native sqlite out of build-time route analysis.
- Smoke test passed: signup → sign-in → get-session with cookie (yagiz@artirfs.com, role user, trustPoints 0).
- SvelteKit 3 notes (for artirfs): config lives in vite.config (no svelte.config.js), imports are `#lib` not `$lib`, Handle is `@sveltejs/kit/hooks`.

### The viral launch plan (decided today)
- **Open signup** — no invites (R16 amended). Speed is the moat; the code is public anyway, so the defense is being first + most trusted.
- **Teacher = defender**: DeepSeek chooses who to work with, awards trust points, fights attackers (WAF bans, monitoring, public incident logs).
- **Cloudflare** before launch (hides IP, DDoS, Turnstile captcha, WAF) + **Resend** for real artirfs.com emails.
- **Zero-knowledge vault** (R29–R32): Argon2id + XChaCha20-Poly1305, server holds only ciphertext, TOTP 2FA required, HIBP k-anonymity breach check, open to everyone from day one with honest "new" labeling.
- Launch: whenever ready, soonest — after Cloudflare + email + vault + load test.

### Public chats (decided today)
- Repo flipped to **public**. All chats with the teacher are published under `docs/chats/` — readable by anyone, forever.
- `tools/chats/export.sh` — one command publishes every opencode session (JSON → Markdown, full tool outputs, secret scan before commit, redaction list).
- artirfs's own transcripts are public too: `docs/chats/artirfs-jobs/` (the awake session + raw job logs).
- Redactions: one desktop filename and the dev smoke-test password; everything else is full transparency.

### artirfs agent fixes (server)
- Ollama default context 4096 was too small for agent loops → systemd override: OLLAMA_CONTEXT_LENGTH=32768, KEEP_ALIVE=30m, NUM_PARALLEL=1.
- Job 1 failed on context limit + huge tool outputs; job 2 rerun with slimmer instructions.
