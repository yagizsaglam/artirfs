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

### First real security scan (built by DeepSeek with Yagiz)
- Ran `pnpm audit` + repo secret scan + vault code review (R13: cybersecurity before features).
- Found and fixed same day: drizzle-orm SQL injection (HIGH), tinypool/vitest RCE (CRITICAL, dev tooling), esbuild dev-server leak (MODERATE), missing CSP + security headers (MEDIUM), vault unlock key-flow bug (HIGH), password generator modulo bias (LOW).
- Result: `pnpm audit` = 0 vulnerabilities, all crypto tests pass, svelte-check clean.
- All findings, fixes, and honest remaining notes are public in [SECURITY.md](SECURITY.md).

### The witness system (built by DeepSeek with Yagiz)
- Discussed the idea of artirfs deleting itself if copied and banning users with their addresses. Honest verdict: self-delete is impossible in open source (the copier reads the code), uncopyable software does not exist, phone-home tracking contradicts offline mode, and doxxing ban lists are illegal. A remote kill switch is a backdoor — forbidden by R25 and a gift to attackers.
- Replaced it with something stronger than the idea: **tamper-evidence, not tamper-proofing** (R33). Nobody can silently change artirfs even once, and any attempt leaves proof that outlives the attacker.
- Built today: `packages/ledger` (append-only hash chain + Ed25519 N-of-M multisig + CLI: keygen/init/append/verify/seal/check/anchor), `tools/gate` (dual-model gate: DeepSeek + Qwen3 must agree, disagreement → human review), Bitcoin OP_RETURN anchoring, sealed manifest with "NOT OFFICIAL ARTIRFS" refusal. 10/10 tests pass.
- New rule R33 added; full spec public in [WITNESS.md](WITNESS.md) — attackable by design.
- Roadmap noted in WITNESS.md: keys on YubiKeys/HSMs (3-of-7), post-quantum signature slot, TEE attestation, mirror rewards via trust points.

### artirfs apps
- macOS desktop app renamed to lowercase `artirfs.app` (tools/macos/build-app.sh).
- iOS app `apps/ios/ArtirfsChat.xcodeproj`: SwiftUI chat for the DeepSeek API, key in device Keychain only, no PC needed. First TestFlight upload failed on missing icon + iPad orientations → fixed: black artirfs icon 1024x1024, all 4 orientations, PrivacyInfo.xcprivacy, CFBundleIconName verified in the built bundle. Ready to re-archive.

### artirfs goes live as a node (built by DeepSeek with Yagiz)
- Bitcoin anchor decision: the anchor is a ~$1 fee per transaction, not one-time — monthly anchoring (~$12/yr) keeps the fingerprints fresh. Not part of artirfs's system; it is an external notary for its history.
- **artirfs is now a living entity on its own host**: deployed to the Hostinger VPS (`artirfs-vps`) — web app rebuilt, DB migrations aligned with the journal, Caddy HTTPS + HSTS live, healthz + public `/ledger.json` + `/anchors.json` served by the node itself.
- **First node registered** in the witness ledger (seq 7, signed by `keys/node.key`), first heartbeat recorded (seq 8). Public trust set in `docs/witness/trust.json` (threshold 1, keys: teacher + node).
- **Sync works both directions**: the Mac pulled the node's ledger (6 → 8 entries) with full chain + signature verification; `heartbeat-check` reports `artirfs-vps: alive`.
- Node cron: ledger sync every 5 min, signed heartbeat hourly. Deploy path: `ops/node/deploy-node.sh` + `ops/node/install-node.sh` (for new nodes).
- Cloudflare + Resend + load-test checklist published in `ops/server/cloudflare.md`; Caddy config in `ops/server/Caddyfile`.
- **Cloudflare live**: domain proxied (104.21.x/172.67.x), SSL Full (strict), nameservers switched at Namecheap. First incident INC-001 (whs.artirfs.com DNS record missing after switch — old portfolio subdomain) detected by the creator's UptimeRobot monitor, fixed by re-adding the A record. Lesson logged in ops/INCIDENTS.md + cloudflare.md.
- **Turnstile live on signup** (R16): widget on the signup page, token sent with signup, server-side plugin enforcing. Proven live: signup without a captcha returns `{"message":"Missing CAPTCHA response"}`. Secrets flow: `tools/secrets/set-secret.sh` — keys typed by the creator into their own terminal, never in chat/repo (R15).
- **Resend**: artirfs.com domain verified (DKIM + SPF CNAMEs). API key next, then real verification emails flow from artirfs.com.
- Vision agreed (replacing the self-destruct idea): no backdoors, no main brain. Even one surviving node with a valid ledger copy = artirfs's memory lives; a quorum signs new decisions (R33).

## 2026-12-16 — Launch gate: load test + origin locked

### Load test (k6)
- Installed k6 v2.4.0 on the Mac and on the VPS (`/opt/artirfs/bin`). First run looked catastrophic (27.5% failures) — diagnosis: the test itself was wrong, not the site. k6 counts any status >=400 as a failed request, so the vault's expected 401 responses were marked failed. Fixed with k6 v2's `expectedStatuses()` and thresholds scoped to `{expected_response:true}`.
- Real results: 0 real failures, all 6 checks pass (home, CSP, healthz, ledger, vault 401 guard, sign-in rate limit). Server idle (97–100% CPU idle, 15GB free RAM) at 50 VUs.
- **Honest finding**: the Mac-side p(95) latency swings wildly (0.9s–2.8s across runs) while the server does <1.5ms of work. The origin is in Brazil; the Mac connects through BKK — the latency gate from the Mac measures the tester's connection, not artirfs. Fix: `tools/loadtest/artirfs.js` now runs without a latency threshold by default, and with `LATENCY_GATE=1` (p(95)<800) when run from the server. Server-side gate result: **p(95)=3.29ms at 50 VUs**. Launch capacity: yes.

### Origin locked to Cloudflare
- Checklist item 3 done: ufw now allows 80/443 only from the published Cloudflare IPv4+IPv6 ranges; the open-to-world rules are deleted. Verified: direct IP access times out, artirfs.com via Cloudflare stays 200, all public endpoints (/, /healthz, /ledger.json, /anchors.json, /vault) healthy.
- Caddy ACME renewal keeps working: HTTP-01 challenges arrive via the Cloudflare proxy (port 80 allowed from CF IPs). Cert valid until 2027-03-14.
- The server IP is now hidden from the internet.

### Ops fixes (server reality vs. scripts, cron outage)
- The ops/node scripts assumed `/opt/artirfs` + an `artirfs-node` service; the real server runs from `/home/artirfs/artirfs` with `artirfs-web` (user `artirfsweb`). Rewrote both scripts to match reality, and made deploys never overwrite the node's ledger (`docs/witness` excluded from rsync — the node's copy is authoritative).
- **Found and fixed a real outage**: heartbeats had stopped ~10h before. Root cause: the `artirfsweb` user had no home directory, so pnpm's corepack cache (`~/.cache/node/corepack`) couldn't be created — every cron run (ledger sync + heartbeat) crashed silently. Fixed: created `/home/artirfsweb`, removed the old `artirfs-witness` cron file, deploy now writes `/etc/cron.d/artirfs-node` and guarantees the home dir. Verified: manual heartbeat landed (seq 13), `heartbeat-check` green.
- **HIBP bug fixed**: `haveIBeenPwned()` (R32 breach check) was wrongly gated on `RESEND_API_KEY` — it's a free plugin unrelated to email. Now enabled unconditionally.
- **Resend verified active**: key in `/etc/artirfs.env`, service restarted with it; API check: artirfs.com `verified`, sending enabled. Verification emails now flow from no-reply@artirfs.com.
- Ledger entries: seq 12 = today's launch-gate decision (signed node.key), seq 13 = heartbeat. All synced to the Mac mirror.

### Launch checklist — DONE
1. Origin first ✓ · 2. Cloudflare on top ✓ · 3. Origin locked to Cloudflare ✓ · 4. Resend ✓ · 5. Load test ✓ · 6. Defender wiring ✓ · 7. Node duties ✓ — **artirfs is ready to announce.**

## 2026-12-16 (part 2) — Identify: the first goal starts

### Captcha bug found by the end-to-end test (before anyone could sign up)
- Negative tests (no token, garbage token) correctly reject. But better-auth's captcha plugin reads the token from the **`x-captcha-response` header**, while the signup page sent it in the JSON body as `turnstileToken` — every real signup would have failed with "Missing CAPTCHA response". Fixed: the page now sends the header. The launch checklist "Turnstile live" claim was only half-proven; this is why we do real end-to-end tests.

### Identify — Phase A: provenance foundation (built by DeepSeek with Yagiz)
- **New rule R34** (see RULEBOOK.md): every upload becomes an artifact — hashed, tagged at birth with the uploader's claim, signed into the witness ledger.
- **DB**: `artifact` + `artifact_verdict` tables (migration 0005). Verdicts are append-only history: each detector run is a new row, never an edit.
- **Ledger**: new `artifact` entry kind + `ledger artifact-register` CLI + `registerArtifact()` module (serialized writes, tests). Every upload signs hash + kind + claim + uploader into the chain — provenance from birth.
- **Web**: `POST/GET /api/artifacts` (+ `[id]`), public registry page at `/artifacts` (claim vs. detector score side by side, hash, uploader, ledger seq), nav links, upload UI for signed-in users. Content stored as `<sha256>.bin` under the artifacts dir; 10MB limit, 30 uploads/hour/user, dedupe by hash (409).
- **Smoke-tested end to end locally**: signup → upload → ledger entry signed with node.key → registry shows it. Detector column empty until Phase B — by design.
- **Drizzle journal fix**: drizzle-kit was upgraded in the security scan; the old-format migration journal (text ids) became invisible to the new drizzle-kit, so `db:migrate` silently stopped applying (installed `|| true` hid it). Rebuilt the journal in the new format on the dev DBs and the server (backup taken first); migrate now applies 0005 cleanly and the installer fails loudly on migration errors from now on.
- Phase B (the detector: text + images + audio signals, honest probability scores, model-family guesses, R17 benchmark with RAID/HC3/Ghostbuster — benchmark-only per R34) and Phase C (voluntary face+liveness badge) are next.

### Remaining before announce
- None. The registry is live; the detector scores arrive in Phase B.

## 2026-12-16 (part 3) — Identify Phase B v0.1 + the internet lawbook

### Identify detector v0.1 (built by DeepSeek with Yagiz)
- New package `packages/detector`: statistical signals (burstiness, sentence-length variance, TTR, repetition, entropy — pure TS, no deps), Qwen3 judge via Ollama (score + model-family guess + reason), honest fusion (55% judge / 45% stats, agreement-based confidence, family guess only when the judge is confident, stats-only fallback with confidence 0.3).
- **First benchmark run — and it was wrong**: the hand-written heuristic was *inverted* — literary human prose scored higher as "AI" than Qwen3 output (accuracy 13.6%). The benchmark exists exactly to catch this. Recalibrated on the 22-sample eval set (grid search over 6 weights) → **90.9%** accuracy, human mean score 0.16 vs ai mean 0.79. Honest caveats logged: 22 samples is tiny, grid-search calibration on the same set risks overfitting — the real numbers come from RAID/HC3 subsets (next session).
- Eval set is public in `packages/detector/eval/`: 11 human samples from Project Gutenberg (public domain, full source URLs in index.jsonl) + 11 generated by artirfs's own Qwen3 14B (think:false, prompts in index.jsonl). No third-party AI data used — R12-clean.
- Wired into the web app: every text upload is queued asynchronously (in-process queue, 1 at a time) → Qwen3 judge on the server → `artifact_verdict` row → shown on /artifacts next to the uploader's claim. Non-text kinds wait for Phase B.2. Deployed live.

### Signup button fix
- The invisible managed-mode Turnstile widget + silent disabled button was the bug (confirmed: creator couldn't press sign up). Fixed: widget is now visible (`appearance: always`), script loads in the page head, and the UI shows explicit states — loading / expired (with re-solve) / blocked (with ad-blocker hint + retry). Deployed live.
- **Then the real bug surfaced (INC-003)**: the CSP from the security scan blocked SvelteKit's inline bootstrap — no client JS ran at all, in any browser. Signup, vault, artifacts, everything interactive was dead since the CSP shipped. Fixed properly with SvelteKit's built-in CSP `mode: 'nonce'` (nonce per request for inline scripts, everything else stays locked). Verified in headless Chrome: 0 violations, state machine runs. Lesson: headers need browser-level verification, not just presence checks.

### R35 — the internet lawbook (new rule)
- `docs/compliance/`: machine-readable `rules.json` with 26 core jurisdictions (consent ages, breach windows, localization duties, transfer rules, official source URLs each) + detailed pages for EU (GDPR+DSA), US (COPPA+CCPA), and TR (KVKK+5651 — creator's home jurisdiction, reviewed). The lawbook is engineering guidance, not legal advice; every correction is ledger-logged. Motivation: the Hostelworld breach letter (name+email+phone leaked) — artirfs's answer is data minimization: hold nothing you can't lose.
- Compliance artifact built: `tools/legal/legal.mjs` — lints any feature description against rules.json (localization conflicts, cross-border transfers, minimization, minors, strictest breach window, honest pending-review count). First run: artifacts registry v0.1 → 3 warnings (TR/CN/RU localization notes), strictest breach window KR 24h. Phase 3: the long tail — every country, official sources first.

### Auth hardening (creator's call: mathematically and logically secure)
- Password policy: minimum 14 characters everywhere (signup, password change, vault master password), strength meter on the signup and change-password forms.
- Login hashing upgraded: Argon2id memoryCost 64MB→128MB, timeCost 3→4. Old hashes still verify (Argon2 params are self-describing); new hashes are stronger. Each login now costs ~0.5–1s of hashing by design — brute force gets exponentially more expensive.
- 2FA: TOTP enable now requires OTP verification (`skipVerificationOnEnable: false`) — no more instantly-active unverified 2FA. 2FA stays required to open a vault (R31); the home page now shows its state and links to the vault page to enable it.
- Change-password section added to the home page for signed-in users.
- Reminder logged: the creator's first account was created under the old 10-char/64MB policy; they should change the password once to move to the new parameters.

## 2026-12-16 (part 4) — the paper, the mind, the sentinel, the lawbook grows

### The whitepaper (docs/PAPER.md)
- Satoshi-style paper, signed openly: Yağız İrfan Sağlam — "Satoshi disappeared. I will not." Covers the four collapses (provenance, identity, privacy, trust), the witness ledger, Identify, the vault, the lawbook, Sentinel, governance R1–R35, honest limits, and the state at publication. Sealed into the ledger as a release artifact with the next manifest.

### The mind (artirfs reads itself, every night)
- `packages/mind`: artirfs builds a digest of its own universal log (rules, logs, incidents, security, compliance, ledger, its previous reflections), thinks about it with Qwen3 (think:false), and writes a reflection — summary, keep, change (proposals only), contradictions, questions — saved to docs/reflections/ and signed into the ledger as a `reflect` entry. Daily cron 02:30. First reflection ran (seq 22): it proposed a bigger benchmark, a wider lawbook, and constant security-header testing. At Level 0 reflections change nothing by themselves; the teacher and creator decide. At Level 1 this loop becomes the self-edit path (R6/R9).

### Sentinel v0.1 (the cybersecurity machine, legal core)
- `tools/sentinel/sentinel.mjs scan [--record]`: own-surface checks (ledger verify, heartbeat, pnpm audit, git head) + OSV querybatch over our lockfile dependencies + GitHub Security Advisories world-watch; every scan can be signed into the ledger (`scan` kind). Weekly cron Sunday 03:30. First run: 0 problems, 0 OSV findings, 10 world advisories.
- The legal boundary is now codified: docs/compliance/cybercrime.md (CFAA, UK CMA 1990, TR TCK 243–246, Budapest Convention) + the lawbook checker flags `probesThirdParties: true` as criminal in all 27 jurisdictions unless `probesAuthorizedOnly`. Third-party scanning happens only with authorization, signed into the ledger.

### Ideas reach the teacher
- Talk-bar ideas: new `reviewed_at` column, GET /api/ideas + mark-reviewed endpoint (teacher role only), /ideas page for the teacher. The creator's account holds the teacher role during Level 0.

### Home page + identity
- The Istanbul collage is the home page (see the design decision, ledger seq 23); auth moved to /auth; favicon replaced: first with the wordmark SVG, then — per the creator — with the official logo (artirfs-logo-siyah-4k.png, the same one the desktop app uses), generated into static/icons (32/192/180).

### Detector fusion v0.2
- First stats+judge bench was honest and worse than stats-only at threshold 0.5 (81.8% vs 90.9%): the judge drags scores toward 0.5. Fix: certainty-weighted fusion — the judge's weight scales with |score−0.5|, so an uncertain judge defers to the statistics. Re-benchmarked on the server: 86.4% @0.5 (was 81.8%), best threshold 0.41 → 90.9%. Full table in packages/detector/eval/RESULTS.md — stats carry the signal; the judge adds model-family guesses. The R17 proof is still RAID/HC3.
- Home page: the talk bar no longer flashes to the top-left on first paint (CSS default position, JS then fine-tunes it).
