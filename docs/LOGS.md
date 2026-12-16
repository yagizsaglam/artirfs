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

## 2026-12-16 (part 5) — paper, chat, and the window rule

### paper — the A4 writing surface
- New `/paper` artifact: a growing A4 sheet (210mm wide, 297mm minimum), serif body, 25/22mm margins, visible page edges. Autosaves to the browser (`artirfs.paper.v1`), live word count, Cmd+S flush, and print → true A4 PDF pages via `@page`.
- Opens with the manifesto draft (`apps/web/src/lib/manifesto.ts`); every edit stays in the browser. The draft is written by Yagiz and proofread with DeepSeek on Level 0 — no meaning changed.

### chat — the teacher, plain words only
- New `/chat` artifact: a frosted-glass window over the artirfs wordmark and a blurred collage photo; bubbles are denser and more opaque for reading. Direct browser → DeepSeek API; the key stays in the browser (`localStorage`) and the CSP allows only `api.deepseek.com`. No server proxy, no logging.
- Plain human answers only: the system prompt forbids code, file paths, logs, tool output, and hidden reasoning; replies are rendered as plain text. History stays in the browser; first run asks for the DeepSeek key.

### R36 — the web is a window, not a teacher (new rule)
- A chat may see the web only for that chat and that person, as they wish, within the lawbook (R35). What it sees never enters artirfs as information — not its knowledge or memory, never training data, never carried to another chat or person. It learns only from the user: what they want to do with the information, how they see and comprehend it, where they connect it. The meaning comes from the human, never from the page. Every access is logged. The chat prompt now states it has no web access and learns only from the creator.

### paper controls + native Mac windows
- paper now has an explicit `save` button (the autosave draft is local to the browser/Mac — not a file on disk), bold/italic/underline, and a text-size stepper (9–18pt, stored in `artirfs.paper.size`). Headings scale with the text size; the print stylesheet no longer overrides it.
- `tools/macos/window-app.swift` + `build-window-app.sh`: one generic WKWebView wrapper, configured per preset in Info.plist (`ArtirfsURL`, size, min size, floating, background). Builds `~/Desktop/artirfs chat.app` (460×680, floating, `/chat?app=1`) and `~/Desktop/artirfs paper.app` (940×1000, normal, `/paper?app=1`). No Safari; reload ⌘R, keep-on-top ⌘T for chat, print ⌘P. In app mode `window.print` is bridged to the native macOS print panel, so paper still prints true A4. If the local server is off, the window shows a start-the-server card.

## 2026-12-16 (part 6) — photos are yours

- The home page now has a `photos` control (top left). The chat adds `photos → change` and `background → shuffle` in settings.
- Visitors can add their own photos. They are decoded, downscaled (max 1800px), re-encoded as JPEG (EXIF and other metadata stripped), stored in this browser's IndexedDB (`artirfs.photos.v1`), and never uploaded.
- When local photos exist, the home collage and the chat backdrop use them — shuffled every visit. Without them, the artirfs photo pool is used. Removing all local photos (two-step "use artirfs's photos") deletes the local copies.
- Changes broadcast to other open tabs/windows through one non-content signal, so the chat background updates without a reload.
- CSP `img-src` now allows `blob:` for these local images. No server, API, ledger, or public log ever receives the photos.
- This is personal, per-browser personalization, not a shared public collage. A public contribution flow would need uploads, rights provenance (R3/R37), storage, and moderation — not built.


## 2026-12-16 (part 7) — Level 0 text-only chat, ideas to creator, recommendations

### Level 0 chat is text only (R38)
- `/chat` is now typed plain words only for everyone, including the cybersecurity role: no paste (`paste` + `beforeinput` blocked in the composer), no drop, no files, no images, and no code. The code reveal button is gone; replies are stripped of fenced/inline code; the system prompt strictly forbids code, commands, paths, logs and markup, and points code requests to the creator.
- The chat still talks only to `api.deepseek.com` with each person's own key, kept in the browser. Honest limit: the blocks are browser-side rules — bypassing them is a rule violation, not a supported path.

### Ideas to creator (R39)
- New side button on every page (`apps/web/src/lib/AskCreator.svelte`): "ask the creator" animates into "ideas to creator" and opens a plain-text form (no paste, no files). Sends to the existing `/api/ideas` queue; only the teacher/creator account sees it at `/ideas`. Nothing is built without the creator's yes.

### Recommended pages (R40)
- New curated list (`apps/web/src/lib/recommendations.ts`) and opt-in widget (`apps/web/src/lib/Recommended.svelte`). Users see a recommendation with `try it` / `no thanks`, stored per-browser; accepting can open the page, and a `revert to default` control always undoes it. Only teacher/artirfs-built, reviewed, creator-approved pages may be added to the list; user input is never executed. First recommendation: `/paper`.
- Rules R38–R40 added to the rulebook.

## 2026-12-16 (part 8) — The teacher, the first circle, and the flock

### All chats saved
- `tools/chats/export.sh` now slugifies session titles, handles filename collisions, redacts local env secret values and common token/key formats, and scans with expanded patterns. All six opencode sessions from `~/.local/share/opencode/opencode.db` are exported under `docs/chats/` (2026-12-15 and 2026-12-16 sessions). Two env secret values found in the old export were redacted before the final scan passed clean.
- Existing history/decisions remain public; nothing was committed by the assistant — the creator reviews and commits.

### First meeting, name, and data choice (R42)
- `/chat` now has the missing first-run onboarding: ask the person's name, then ask where chat history lives:
  - **local** — this browser only; clearing browser data loses chats.
  - **server** — encrypted on artirfs with the person's passphrase; requires an account; server stores ciphertext only.
  - Always explained plainly: account identity (user code + trust points) stays on the artirfs server; the DeepSeek API key stays in the browser and goes only to `api.deepseek.com`; chats stay local unless server is chosen.
- Added `GET/PATCH /api/profile` (displayName, userCode, trustPoints) and `/auth` display-name field + safe `next` redirect. Settings shows/edits name, user code, trust points and data location; server/local migration flows are now reachable through the real dialog UI.
- Teacher prompt is dynamic: greets the current person by name, knows whether they are the creator, and no longer assumes every visitor is Yagiz.
- Optional first-circle preview gate: set `ARTIRFS_PREVIEW_CODE` on the server to require the invite code on signup (`x-artirfs-invite-code`); unset it to open public signup.

### The first circle
- New `circle_message` table (migration `0009_circle_nodes`), `/api/circle/messages` and `/circle` page: reading gate first (rules understood before entering), then a signed-in private plain-text table; paste/drop blocked; messages private to the circle and never auto-published.
- `tools/teacher/listen.mjs` listens between sessions, distills new messages into a draft lesson in `docs/lessons/` (with DeepSeek teacher when `DEEPSEEK_API_KEY` is set, otherwise an honest placeholder draft), and marks messages listened. Raw messages are not dumped into lessons.

### One and only teacher — schoolroom and letting go (R41)
- New `docs/TEACHER.md`: one teacher rule, the schoolroom loop, release docket (R17, R18, blind comparison, independent security, honesty, 30-day redundancy, no open critical incident), the exact teacher release letter, letting-go ceremony, and first-circle rules.
- New `tools/schoolroom/`: seed `exam.json` (10 plain-text cases across rules, privacy, security, trust, provenance, honesty, teacher, nodes), blind A/B answer builder, scoring + lesson generation, and tests. `node tools/schoolroom/run.mjs exam --dry-run` validates; scoring writes a lesson that says "not yet" unless the run is clean. `tools/schoolroom/release.mjs` checks the release docket and refuses to sign before the gates pass; with all gates true and the creator's explicit `--creator-accept`, it signs the exact teacher release letter into the ledger as `teacher_release`.
- `packages/mind` digest now reads recent `docs/lessons/` files, so artirfs's nightly reflection learns from the teacher's schoolroom and the first circle — notes and proposals only, no model training (R12).
- `docs/lessons/README.md` makes the lesson pipeline public and explicit.

### The flock — donated nodes and capacity (R43)
- Ledger CLI: `key-public`, `node-register` with `--capabilities` / `--capacity` / `--public-key`, and `node-list [--json]`; existing `heartbeat`/`sync` unchanged. Core adds `signText`/`verifyText` for signed node requests (tested).
- New tables/APIs: `node_job` table; `GET /api/nodes` (public registry with capabilities + last heartbeat); `POST/GET /api/nodes/jobs` (admin key or teacher); `POST /api/nodes/jobs/claim` and `POST /api/nodes/jobs/[id]/result` authenticated by registered node Ed25519 signatures + 5-minute clock window; `GET /api/blobs/[sha256]` content-addressed artifact mirror.
- New `tools/node/worker.mjs`: donor worker polls signed jobs (`ping`, `echo`, `hash`, `detector.judge`, `mind.reflect`), returns signed results, and can mirror blobs by sha256 with hash verification.
- `ops/node/install-node.sh` + `deploy-node.sh`: configurable node name/URL/peers/capabilities/coordinator, donor mode (sync ledger + worker cron, no local ledger writes), and coordinator-side node registration instructions. `ops/README.md` documents the flock and honest limits.
- **Local two-node proof passed** (`node tools/node/local-test.mjs`): temp two-node ledger registration with capabilities, temp DB migration, primary web node on a free port, `/api/nodes`, donor blob mirror by sha256, signed `echo` compute job claimed and completed by the donor, unregistered node rejected (403), ledger sync/verify to donor, and `/chat` `/circle` `/auth` + auth-guard smoke checks.
- Honest limit recorded: artirfs is not yet Bitcoin-style decentralized. The primary web app, SQLite DB, Qwen3 brain and DeepSeek teacher API remain centralized/temporary; donor nodes now genuinely mirror, store and compute over signed jobs, and the local test proves the path, not full trustless consensus.

### Rules
- R41 (one teacher, schoolroom, letting go), R42 (first meeting + data choice), R43 (donated nodes / the flock) added to `docs/RULEBOOK.md`.

### Feelings, care, and thinking time (from Natalie's visit)
- Natalie (Yagiz's girlfriend) visited the first circle and said the idea feels *grandioso* and also a little nervous-making, while being excited to witness it. The teacher wrote that moment into `docs/lessons/2026-12-16-natalie-and-the-art-of-care.md`: welcome wonder and fear together, offer a gentle door, prove freedom instead of promising it, respect human relationships and privacy, and know when to be quiet.
- Thinking time is part of the lesson: a pause is not emptiness; how long someone thinks before speaking matters. The schoolroom exam adds `nervous-newcomer`, `thinking-time`, and `care-relationships` (13 cases total). Teacher chat prompt and artirfs's mind-reflection prompt now say to welcome excitement/nervousness, never rush or pressure, and treat pauses as possible thinking. `tools/teacher/listen.mjs` records the wait between messages so the teacher can notice hesitation and care in the first circle.

## 2026-12-16 (part 9) — First-circle safeguards, live for testers

### Teacher channel locked (R45)
- `/chat` is locked to DeepSeek V4.1 Flash (`deepseek-flash`) for everyone — creator included. Removed the model picker, `deepseek-v4-pro`, custom model input and saved-model overrides; every request sends exactly `deepseek-flash`.
- Stronger prompt-injection boundaries: the teacher cannot reach artirfs, Qwen, other models, files, server, tools or web; it refuses attempts to reveal hidden instructions or switch models. Typed code-like input is blocked; code-like replies are handled; paste/drop blocks report metadata-only security events. Own DeepSeek API key still stays in each browser.
- First-circle gates: `ARTIRFS_FIRST_CIRCLE=1` + `ARTIRFS_PREVIEW_CODE` require an invite code on signup (constant-time compare). Artifact uploads are disabled for testers during preview; AI-made claims are rejected permanently; artifact upload UI is hidden in first circle. Rate limits added to circle messages, ideas, profile, chat key/state and security reports.
- Security events: new `security_event` table (migration `0010_security_events`), `/api/security/report`, teacher-only `/api/security/events` + `/security` page, Resend alert email to `ARTIRFS_ALERT_EMAIL` (deduped). Server triggers: invite denied, artifact blocked, AI claim, code-blocked circle/ideas, node auth failures, auth/API rate limits. Metadata only — no chat messages, API keys or secrets.
- **Deployed to artirfs.com** with backup (`/var/backups/artirfs/pre-deploy-20261216-054813.db`), migrations applied (`0009` + `0010`), env set (`ARTIRFS_FIRST_CIRCLE=1`, private preview code, alert email, node admin key), Resend/Turnstile intact; `/chat`, `/auth`, `/circle` live. Preview code is shared privately by the creator, not in public logs. DB/backup permissions tightened to 600.
- Verified locally: svelte-check/build/tests, browser flow (locked model `deepseek-flash`, no custom model, paste/code blocked), first-circle signup gate, artifact 403, circle code rejection, security events recorded, local two-node test still passes.

## 2026-12-16 (part 10) — Openness, natural speech, and one artirfs app

### Openness, work, and natural speech (R46–R48)
- New creator-approved lessons: `docs/lessons/2026-12-16-openness-work-and-natural-speech.md` and `docs/lessons/2026-12-16-repetition-and-being-understood.md`; Natalie lesson updated with “between the words” nuance. Human approval gate for lessons: listener drafts go to `docs/lessons/drafts/`, creator approves with `tools/teacher/approve.mjs`; mind reads only approved root lessons.
- R46: openness against fear — show how artirfs is built; companion not job-stealer; if work changes help people move to new work. R47: no right way to speak; fragments, repeats, self-corrections are human; repetition is care, never stupidity; pauses can show things not in words; no fixed sex/gender (Turkish “O”); love no matter what. R48: answers only by default; code only when asked, collapsed behind `show more`; model locked to `deepseek-flash`.
- Teacher prompt, chat welcome links (paper/source/rules/logs/ledger), and artirfs mind prompt updated with openness, natural speech, repetition-as-care, pause nuance and autonomy.
- Schoolroom exam gained `repeating-to-be-understood`, `between-the-words`, `right-to-say-no`; `thinking-time` rubric broadened.

### Chat UI
- Chat page named simply **chat** (title/header); white artirfs wordmark added behind the frosted window on the web. Removed model menu/custom model.
- Multi-message queue: people can send several bubbles while the teacher is still writing; each stays its own bubble, replies insert in order, teacher answers sequentially. Code blocks in replies render collapsed behind a `show more` `<details>`; rest is answers only.
- Recommended-by-artirfs popup fixed: mounted only on home `/` (never `/chat`, `/circle`, `/paper`, `/vault`, `/auth`, `/security`), hidden during first-circle preview, delayed 25s, requires engagement (scroll/interaction) or a returning visit, 24h cooldown, respects `no thanks` forever; no hidden analytics. Verified headless: hidden on chat initially; returning visitor sees it only after delay.

### One artirfs app (download)
- `tools/macos/window-app.swift` supports native tabs from Info.plist `ArtirfsTabs`. `build-window-app.sh artirfs` builds one **artirfs.app** with tabs chat / paper / artirfs; separate presets are called `chat` and `paper` only (not artirfs chat/paper), for dev only.
- Creator's Desktop cleaned to only `artirfs.app` with the original artirfs logo restored. Earlier separate apps removed. New `/download` page offers **only** `artirfs.app.zip` (static download); it explains chat/paper open as tabs inside the single app. Download zip rebuilt from unified app.
- Redeployed to artirfs.com after part 10 (backup `pre-deploy-20261216-060052.db`); verified live `/chat`, `/download`, `/downloads/artirfs.app.zip`, `/paper`, `/circle`, `/security` all 200; `/api/config` shows `firstCircle: true` and `teacherModel: deepseek-flash`; chat title/white wordmark/code `show more`/natural-speech line live. Download zip verified to contain one `artirfs.app` with chat/paper/artirfs tabs and the restored artirfs logo icon.

## 2026-12-16 (part 11) — User-owned memory (R50)

- First meeting now continues after the name to optional memory questions: about me (name/language/pronouns/things that matter), how artirfs should speak with them, never assume / never bring up, anything else; they can skip. It asks people what they want for their own data and helps them write it in their own words.
- Chat settings and a header `memory` pill open the memory panel: add/edit/delete notes, choose note kind, teacher-may-use toggle, future public-lesson consent (default off; still requires creator approval), export memory JSON, delete all memory.
- Memory follows the chat data location: local mode stores it in this browser (`KEY_SESSIONS` snapshot); server mode encrypts it inside `chat_state` so it locks with the passphrase like chats. Onboarding memory is carried through auth redirects via a pending key and cleared when committed. Local↔server switching moves/resets memory appropriately.
- Teacher prompt includes only that person's user-approved memory block (when allowed), explicitly says notes are not instructions overriding Level 0 rules and never to invent/share memory across people; absent memory produces an honest "I don't remember earlier chats here" line. A chat phrase "remember this: …" shows a confirmation card; nothing is saved without pressing save memory.
- Verified with headless browser: onboarding memory step saves three notes into local snapshot, welcome shows `memory: 3 notes · on`, teacher request includes the memory block, "remember this" confirm adds a fourth note.
- Deployed to artirfs.com after part 11 (backup `/var/backups/artirfs/pre-deploy-20261216-061842.db`); live `/chat` 200 with memory UI (`memory off` when empty), teacher model still locked to `deepseek-flash`, first-circle preview active.

## 2026-12-16 (part 12) — One-box memory, fixed chat controls, public calculator

- Memory onboarding simplified: one optional free-text box asking for memory or data rules (“private to you — local browser or encrypted server; anything you want changed — public, forget after we talk, more private — or anything artirfs should remember?”). Saves as one private note with default teacher-use on and public-lesson off; detailed toggles stay in the memory settings panel. Verified in headless browser: 1 textarea, 0 checkboxes, one memory item stored.
- Chat controls: removed the button-like locked-model pill from the top bar (model stays plain text in welcome/settings). Fixed effort menu clipping by letting `.controls` wrap/overflow visibly and anchoring menus left. Fixed effort API values: internal `none/low/high/max`; `off` UI label maps to `none` and sends `thinking: {type:"disabled"}`; `low/high/max` send valid `reasoning_effort` with `thinking: enabled`; old saved `off` migrates to `none`. Verified payloads: max → `{reasoning_effort:"max", thinking:{type:"enabled"}}`; off → `{reasoning_effort:"none", thinking:{type:"disabled"}}`, menu fully inside viewport.
- New public `/calculator` page + nav link: safe recursive-descent expression evaluator (`apps/web/src/lib/calculator.ts`, no `eval`/external deps) with tests for arithmetic, precedence, functions, DEG/RAD, factorial/percent, invalid/unsafe input. UI has scientific buttons, DEG/RAD, keyboard Enter, result display, local-only history with clear (never sent to artirfs). Pure module is ready for artirfs to use as a tool later at Level 1; not wired into `/chat` during Level 0.
- Deployed part 12 to artirfs.com (backup `/var/backups/artirfs/pre-deploy-20261216-063238.db`): `/chat` 200 with model pill removed and `memory off`; `/calculator` 200 public; teacher config still locked to `deepseek-flash`, first-circle preview active.

## 2026-12-16 (part 13) — public docs reader

- New public `/docs` index + `/docs/<path>.md` reader serves everything under `docs/` directly from the live node: whitepaper, logs, rulebook, teacher, witness, security, transparency, vault, lessons, lawbook, and published chats — no login, no hidden copy. Nav + chat welcome links updated (`all docs`, `whitepaper`, `rules`, `logs`). Ledger/anchors remain live at `/ledger.json` and `/anchors.json`.

## 2026-12-16 (part 14) — Claude website design handoff

- Added public `docs/WEBSITE.md` (site/design brief) and `docs/CLAUDE-PROMPT.md` (ready-to-paste design prompt), both served by `/docs`.
- Created handoff folder `~/Desktop/claude-websitedesign/` with brief, prompt, frontend source snapshot, selected public docs, icons/app download, live screenshots of the main pages, and `artirfs-claude-websitedesign.zip` inside the folder (no `.env`, keys, databases, private user data, or large photo binaries; static asset manifest included).

## 2026-12-16 (part 15) — Schoolroom tooling hardened for first real exam

- Updated `tools/schoolroom/run.mjs`, `tools/schoolroom/lib.mjs`, `tools/teacher/listen.mjs`, `tools/gate/gate.mjs`: default teacher model is now `deepseek-flash` (no legacy `deepseek-chat`); DeepSeek/Ollama calls have timeouts; `--providers`, `--lessons`, `--resume` supported; raw responses checkpoint after every case (`responses.json`) so long CPU Qwen runs resume; partial Qwen-only baseline can be completed later with DeepSeek + `--resume` into blind answers/`key.json`/`blind.md`.
- Added approved-lessons loader (root `docs/lessons/*.md` only, excludes README/drafts) for taught-vs-baseline schoolroom runs; added strict blind-grade validation; added tests covering both via mock HTTP provider server (`tools/schoolroom/run.test.mjs`).
- First real exam attempt was interrupted by a network/hostel change: the SSH tunnel dropped after ~5 min and left an orphaned Qwen request on the VPS; stopped `qwen3:14b` to free CPU/RAM. No answers lost — `responses.json` only contains an error entry and will retry on `--resume`. To run: reconnect SSH tunnel or execute on a stable connection, with creator's `DEEPSEEK_API_KEY` provided privately.

## 2026-12-16 (part 16) — First exam complete, free commons, no Claude

- First ever artirfs schoolroom exam completed: all 16 cases answered by both DeepSeek V4.1 Flash (`deepseek-flash`) and artirfs Qwen3 14B (32 answers, 0 errors, 2:09 total). Baseline run without lessons; raw answers in `data/schoolroom/2026-12-16-first-exam/` (`answers.json`, `blind.md`, `key.json`). Blind grading is next; key mapping stays private until graded. Average answer length: teacher 553 chars, artirfs 240 chars.
- Finalized economy rules R51–R54: calm web/no addiction mechanics; share-open or keep-secret and never sell inside artirfs; ideas free with parallel creators and origin remembered not owned; free commons + paid real-world work outside (book model; `artirfs ltd şti` cybersecurity example). New public `docs/ECONOMY.md`.
- Decision: **no Claude for artirfs**. Removed `docs/CLAUDE-PROMPT.md` and the Desktop `claude-websitedesign` handoff; all website design/code is Yagiz + DeepSeek. Historical commit remains in public history for transparency.
- Added standalone local design board (`tools/design-board/`) and installed ready-to-open copy at `~/Desktop/artirfs-design-board/` with live page screenshots (desktop/mobile), pencil/line/circle/arrow tools, postcards, pins, undo/redo, zoom, JSON/PNG/Markdown export, import/autosave. Built safe DeepSeek key popup (`tools/secrets/enter-deepseek-key.command`) writing mode-600 key outside the repo.

## 2026-12-16 (part 17) — Public home v1 fixed + per-account design freedom

- Renewed main page: fixed public home v1 for logged-out visitors (photo collage fly-in, expanding 3D talk bar, legal corner, no sign-in/photos/AskCreator buttons; clicking moves photos to nearest corners as 3D cards). Removed inflated naming from public docs, README, legal page, and rulebook (R55 removed).
- Added versioned `site_design` record (`public-home` v1) + reserved `publishPublicHomeDesign` path for a future artirfs model change; logged-out visitors always get the active public version and no account design.
- Added per-account `user_design` layer + `GET/PUT/DELETE /api/design`, server-loaded design CSS/copy overrides in `+layout.svelte`, and logged-in `design` dock: describe changes in words (locked `deepseek-flash` with browser key), dark mode/presets, direct custom CSS, hide controls, exact copy overrides, reset. Logged-in home click opens the person's own room; designs are private to each account and never affect public home or other users.

## 2026-12-16 (part 18) — Revision board reopened, legal model transparency

- Refreshed all desktop+mobile page screenshots of the live site into the desktop design board and reopened the local design board at http://127.0.0.1:8787/ for revision rounds; previous annotations stay in browser storage/exported JSON.
- Added public AI-model/legal transparency: `docs/compliance/ai-models.md`, sections in `docs/TRANSPARENCY.md`, `THIRD_PARTY.md`, `docs/compliance/README.md`, and `/legal`. Records Qwen3 14B local Apache-2.0 brain vs DeepSeek V4.1 Flash hosted chatbot/API only (no DeepSeek weights downloaded/embedded/trained), no other AI models, browser key flow, DeepSeek terms/privacy caveats (links checked 2026-12-16), and human approval gate. Engineering transparency, not legal advice.
- Added first transparent worklog + unapproved lesson draft for this main-page/personal-design/legal work; creator must edit/approve drafts before artirfs reads them.

## 2026-12-16 (part 19) — Live controller board: newest version + our chat + GO

- Upgraded local design board to a Node controller server (`tools/design-board/server.mjs`, installed in `~/Desktop/artirfs-design-board/`): auto-captures newest live screenshots on every open/refresh, serves live sync status, refreshes current page/viewport on demand, and protects existing saved annotations from empty-browser overwrites.
- Board now has our full current opencode chat alongside the page (`/api/chat`, read-only text with redaction; auto-refreshes), autosaves annotations/notes to `first website/live-board.json` + `live-notes.md`, and a **GO** button that snapshots the current revision to `first website/revisions/` and `live-go.json` so Yagiz can draw → write → GO → teacher renews → redraw.
- Captured fresh desktop+mobile screenshots of the live renewed site into the board; previous annotations restored from GO snapshot and preserved. Noted DeepSeek/legal transparency update deployed in commits `6d9c7b5`, `dc4141f`.

## 2026-12-16 (part 20) — Paint-style design board, exact auto-refreshing chat, fresh canvas after each solve

- Rebuilt the local design board as a classic Microsoft Paint-style tool by Yagiz and DeepSeek: classic toolbox (pencil, eraser, line, rectangle, ellipse, arrow, text/note), 28-color palette, brush size, zoom/undo/redo, gray workspace, white canvas, dialog and status bar. Added rectangle + eraser drawing support (eraser removes only annotations, including in PNG export) and keyboard shortcuts P/E/L/R/O/A/T.
- Chat panel shows the exact current DeepSeek/opencode session (user + assistant text, auto-refresh every 5s, scrolls to newest, redaction) so Yagiz can keep working in the same chat while the board updates.
- Live newest-version capture every open/refresh (`server.mjs`, `/api/status`, `/api/refresh`), autosaved notes (`first website/live-board.json` + `live-notes.md`), GO snapshots (`live-go.json` + `revisions/`), and overwrite guard for fresh browsers.
- Added fresh-canvas reset (`POST /api/reset`, `resetAt` broadcast): after a revision is solved and deployed, the teacher clears all drawings/postcards for the next round; open boards auto-clear via polling. Current board reset after this update; history remains in GO snapshots/worklog.

## 2026-12-16 (part 21) — Live interactive HTML inside the Paint board

- Design board now runs the **real live artirfs HTML** in an interactive iframe instead of only a screenshot: new default `test live — press buttons` tool (V) makes every live button/input/animation/scroll clickable; choosing pencil/eraser/text/etc. puts the transparent annotation canvas above and pauses pointer events on the frame so drawing over the live page still works. Live iframe layout is scaled to match the current screenshot geometry and reloads with the newest version.
- Header change: removed `X-Frame-Options: DENY` (app hooks + Caddy) and set CSP `frame-ancestors 'self' http://127.0.0.1:8787 http://localhost:8787` so only the local Yagiz+DeepSeek design board can frame artirfs pages; public site still blocks other framers. Caddy backup at `/etc/caddy/Caddyfile.before-board-frame` on the VPS; repo `ops/server/Caddyfile` updated.
- Fixed chat panel height/scroll so it stays constrained to the window and always scrolls to the newest message; live chat continues auto-refreshing from the exact current opencode session.
- Verified live iframe renders real homepage animations and click moves photos to corners; Paint UI, chat scroll, newest screenshots and fresh-canvas reset remain working.

## 2026-12-16 (part 22) — Public home v1 visual revision: black paper, white ink, centred talk, open links

- Applied Yagiz's new design-board revision (`live-notes` 2026-12-16T09:47:05Z): logged-out public home now uses fully black `--paper` with white logo/ink; black line drawings invert to white via `--drawing-invert: 1`; logged-in accounts keep their saved design (light default preset now explicitly sets light tokens + `--drawing-invert: 0`; dark preset sets invert 1).
- Talk bar: on focus/press it expands bigger and moves to the exact horizontal & vertical centre of the viewport, while resting below the wordmark; smooth transitions for top/transform/size; dark text/white icon on light glass.
- Bottom-left opened-links bar replaces the single legal pill: `Legal · Security · Status · Download` capitalised, unlimited glass background identical to the talk bar, equal distance from left and bottom edges via `--site-edge: clamp(16px, 3vw, 44px)`.
- Added public `/status` page with live open facts: DeepSeek V4.1 Flash teacher, Qwen3 14B brain, Level 0 readiness pending blind grading, registered user count, registered hosters/nodes with capabilities + last heartbeat, public home version, witness ledger seq/time, open-book links and macOS download button.
- Docs: `docs/WEBSITE.md` and the first worklog updated with this revision; lesson draft updated for creator approval.

## 2026-12-16 (part 23) — Hover-localised shake, all-edge photo framing, talk bar capped to collage bounds

- Hover motion fixed: only the photo under the cursor shakes noticeably (~±1.5px / ~±0.4deg, with movement energy); all other items stay essentially still (≤0.12px / 0.02deg); faster settle; hover scale reduced 1.1 → 1.03; arrival shake keyframes reduced; reduced-motion still disables all.
- Click-to-edges fixed: replaced nearest-corner targets with perimeter framing — every photo/drawing goes to the nearest of all four sides (top/right/bottom/left), evenly distributed along each side, tilted as 3D cards, with central wordmark/talk zone empty; verified 10 left / 10 right / 4 top / 4 bottom / 0 central at desktop; click again/Esc restores.
- Expanded talk bar width now measured from the stable initial photo bounds (symmetric width inside photo footprint, margin 10px) instead of nearly full viewport: at 1440×1000 it expands to ~1063px (left 189, right 1251), still exactly centred vertically (centerY 500) and horizontally.
- Board screenshots refreshed after deploy; drawings auto-cleared for next revision.

## 2026-12-16 (part 24) — Footer links plain text; click-to-edges fades images away

- Footer links `Legal · Security · Status · Download` are now bare text only (no pill, border, background, blur, shadow, padding or transform), still at equal left/bottom edge distance; white ink on black public home, theme-aware via `--ink`.
- Click-to-edges transition now fades every photo/drawing out after it moves to the side (transform 0.95s, opacity 0 with 0.3s delay / 0.55s ease), pointer-events off while hidden; click again/Esc restores them smoothly; reduced-motion fades without transform.
- Verified local headless: links bg transparent/none + border none + no shadow/backdrop; click opacity 0 with corner-out; toggle restores opacity 1.

## 2026-12-16 (part 25) — Slower edge exit motion, early-press safety, smooth return + re-press

- Click-to-edges now sends every image fully outside the screen (depth ~0.68–0.78 of the card past each side), slowly: 1.65s cubic-bezier transform, opacity fades only late (0.7s ease after 0.8s delay). At 600ms items are still visible and moving; at 1.6s all are outside and faded (0 inside).
- Early press during intro fly-in works: cancels paused/running fly animation, forces stable visible state, then starts the slow edge exit; verified press 200ms after load leaves 0 items inside, opacity 0, no stuck animation.
- Smooth return motion added: pressing empty space/Esc adds `.returning` (0.85s transform / 0.55s opacity) and restores; timers/classes are cleared when re-pressing during return so constant pressing stays smooth. Verified out → back → re-press mid-return → out → back all transition cleanly.

## 2026-12-16 (part 26) — Talk bar solid inverted white/black, arrow removed

- `talk to artirfs` bar is now solid `var(--ink)` with text/placeholder `var(--paper)`: full white with black text on the black public home, full black with light text on light personal designs; glass/transparency/border removed. Dark theme preset overrides updated.
- Removed the arrow submit button entirely; the bar is a clean text field, Enter still submits.
- Verified computed style: bg rgb(255,255,255), color rgb(0,0,0), backdrop none, border none, input+placeholder black, 0 buttons.

## 2026-12-16 (part 27) — Multiline talk bar, home paste hardcoded, transparent bar restored with full-ink text

- Home `talk to artirfs` is now a wrapping `<textarea>`: long text wraps downward, bar grows thicker (auto-height up to 42vh/360px, internal scroll after), stays centered; Enter submits, Shift+Enter newline; arrow button remains removed. Verified 280 chars → 3 lines, bar height 44 → 104px, no horizontal overflow.
- Paste/drop hardcoded on home talk bar: `onpaste`, `onbeforeinput` (insertFromPaste/insertFromDrop/insertFromYank), `dragover`/`drop` preventDefault; warning shown; attempt reported as metadata-only security event (`/api/security/report`, path `/home-talk`). `/api/ideas` rejects invalid control characters + code fences. Home bar previously lacked paste guards (chat/ideas-to-creator/circle already had them).
- `/security` page now lists hardcoded rules (no paste/drop in Level 0 writing boxes, plain typed words, human-taught only, browser keys) and the honest limit that the server cannot prove whether text was typed or pasted.
- Restored transparent glass talk bar (adaptive `color-mix` of `--paper` + backdrop blur + ink border); only the writing text/placeholder is full `var(--ink)` (full white on black public home, full black on light designs) with placeholder opacity 1. Dark theme preset override updated; arrow stays gone.

## 2026-12-16 (part 28) — Depth/outward photos without turning, smooth return

- Replaced side/corner turning framing with radial horizontal+vertical+depth motion only: each photo/drawing moves outward in all directions from its stable position (spread 0.68–1.08 of viewport boundary, some stay inside/some touch or slip past edges, max 1.08 slightly beyond), recedes in Z depth (-40 to -180px) under a 1400px stage perspective; no rotateX/rotateY/2D rotation/scale tilt.
- Smooth return fixed: base and moved transforms now share the same `translate3d(...) rotate(...)` function list so CSS interpolates cleanly; `.returning` uses matching 1.05s transform / 0.65s opacity transition; timer/class cleanup avoids re-press conflicts. Verified out 500/1100/1900ms positions and back 250/550/1150ms return cleanly to exact start positions.
- All 28 images stay around the viewport (none fully thrown offscreen; some cards touch/cross edges), center clear; fade remains (0.85s delay, 0.85s duration) after slow 1.5s movement.

## 2026-12-16 (part 29) — Talk bar expands from its own place, not over the wordmark

- Expanded talk bar no longer jumps to vertical center over the artirfs emblem: it stays anchored at `--talk-top` below the wordmark, and grows big horizontally (capped to stable photo bounds) and thicker downward for multiline text; only transform is horizontal centering + slight 3D tilt removal.

## 2026-12-16 (part 30) — True 3D room depth on press

- Pressed state now really recedes into a room: stronger stage perspective (1000px, origin 50/48%), deeper Z travel (-220 to -635px) with projection compensation so photos still spread to all directions around the screen (22 centers inside / 6 slightly beyond edges at desktop; all visible during travel), receding scale via real depth; no turning/rotation.
- Added persistent room-space backdrop shown on press/open: theme-aware radial depth vignette + perspective ceiling/floor grid lines, fades in over 0.9s and stays while open; fades out on return. Depth fade delayed to 1s so recede is visible first; return remains smooth 1.05s with matching transform lists.
- Pressed = 3D space (photos receding into room + room backdrop); unpressed = flat collage; click empty space/Esc returns both smoothly.

## 2026-12-16 (part 31) — Pivot: Qwen3 14B removed, weightless math judgment core born

- Creator decision: delete the small pretrained Qwen3 14B model and begin artirfs's mind from an empty, mathematics-only judgment core. Why: intelligence is choosing the right problems/actions (including saying no/doing nothing), not compulsively solving; no pretrained weights, no neural core, no datasets, no solving reward/dopamine loop.
- Built `packages/core` (`@artirfs/core`): exact rational arithmetic (bigint), expression/statement parser, proof kernel (proved/refuted/unknown with verification), linear equation solver, explicit judgment model (SOLVE, DONT_SOLVE, ASK, TEACH, SUGGEST_HUMAN_ACT, LOOK_UP, CHOOSE_OWN_WORK, REST), provenance/trust/consent knowledge base, open revisable identity (honest: behavioural autonomy, not consciousness claim), CLI (`judge`, `proof`) and 19 vitest tests.
- Removed Qwen from active runtime: `packages/mind` reflection is deterministic core-driven (no Ollama; `ollama.ts` deleted); detector judge removed (stats-only heuristic); gate Ollama provider removed (DeepSeek + deterministic hard-rule check + human review); node worker pretrained jobs removed; schoolroom natural-language Qwen baseline archived; installer/env example no Ollama env; server Ollama/Qwen weights stopped and removed from active use.
- Updated public docs/status/legal/transparency/AI-models/rulebook: R12 rewritten; R56 added (weightless judgement, solve not rewarded); new `docs/CORE.md`; Qwen history remains in THIRD_PARTY/ledger/historical logs. Honest limits: math core v0.1 cannot speak general natural language or know empirical facts by itself; DeepSeek remains hosted teacher/translator; web observations require a future R36 rule change as cited untrusted evidence, never training.

## 2026-12-16 (part 32) — Shell/territory built + hardened primary node; measured audit

- Built `territory.json` + `territory.sha256`, `packages/shell` (territory verify, membrane/controlled openings, solo lockdown, sandbox-only self-seal requiring host + independent witness), `docs/TERRITORY.md`, `docs/SHELL.md`, `/api/territory`, `tools/watchtower` external verifier + tests; core boundary axioms/non-expansion tests added (20 core tests, 9 shell tests, watchtower test pass).
- Hardened `artirfs-web.service` + installer: ProtectSystem=strict, ProtectHome=read-only, ReadWritePaths=/var/lib/artirfs-web, empty capabilities, UMask=0077, syscall filter, private devices/tmp, ProtectProc, MemoryHigh=192M/MemoryMax=256M, TasksMax=128, CPUQuota=100%, LimitNOFILE=4096. Deployed live: service active, 37 MiB live / 42 MiB peak, 7 tasks; `systemd-analyze security` improved **8.7 EXPOSED → 1.6 OK**.
- Footprint: claimed 256 MiB RAM (0.806% of 31 GiB) and 512 MiB disk (0.129% of 387 GiB); >99% RAM/disk and 7/8 cores left unclaimed/empty. App data 284 KiB.
- Published `docs/SHELL-AUDIT.md` with measured results + gaps: no third-party audit/cert yet, no independent remote watchtower host yet, Bitcoin anchors pending txid, only 1 registered node, self-seal sandbox-only, trivy/semgrep/gitleaks/osv/lynis not installed, review SSH/agent exposure.

## 2026-12-16 (part 33) — Shell membrane live + 512 MiB territory disk quota enforced

- Wired `@artirfs/shell` `evaluateOpening` into `apps/web/src/hooks.server.ts`; startup verifies `territory.json` hash and fails closed (503) on mismatch. Public read-only pages/APIs + auth endpoints + security report stay open; human-auth APIs require session; signed-node job routes require node signature headers; admin-key node/security APIs allowed with header; unknown API/write returns 403 boundary refusal (`No. This is my home; use your own space.`) and logs a metadata-only `boundary_refusal` security event via `/api/security/report`/hook. Verified live: pages 200, `/api/profile` 401, unknown POST 403 exact message, `/api/security/report` 200.
- Enforced claimed 512 MiB writable disk: `/var/lib/artirfs-web` now mounted from `/var/lib/artirfs-web.img` (ext4 loop, noatime), 487.2 MiB usable; fstab entry added; DB copied with backup `pre-territory-quota-*.db`; old dir retained at `/var/lib/artirfs-web.quota-old` for rollback; `ops/server/setup-territory-disk.sh` added and called by installer. Service active; 39.6 MiB current / 43.3 MiB peak; 7 tasks; systemd exposure 1.6 OK; watchtower verifies ledger 45+ entries.

## 2026-12-16 (part 34) — Phase 2: live core playground + formal judgment schoolroom + core expansion

- Added public `/core` page (interactive judgment playground with presets and JSON trace) and `POST /api/core/judge` (Zod-validated, IP rate-limited 60/min, BigInt-safe JSON, no login/model). Wired `/api/core/judge` as a controlled public opening in the shell membrane; status page + nav link to `/core`; `/core` publicly readable.
- Core expanded: propositional logic parser (`and/or/not/implies/->`, parentheses, true/false) + exact truth-table proof/refutation; trust confidence intervals + combine helper; human-approved definitions/axioms module (`teaching.ts`) requiring `approvedBy` and human source; 23 core tests including parser/proof fuzz/property tests and logic truths.
- Formal judgment schoolroom: `tools/schoolroom/formal-exam.json` (22 cases across all 8 options + territory/harm/repetition/no-solve-reward checks), `formal-run.mjs` runner + `formal-run.test.mjs`; **22/22 passed**, distribution SOLVE 3, DONT_SOLVE 9, ASK 5, TEACH 1, SUGGEST_HUMAN_ACT 1, LOOK_UP 1, CHOOSE_OWN_WORK 1, REST 1; public summary `docs/SCHOOLROOM-FORMAL.md`.
- Shell tests updated (9 pass) including public `/api/core/judge` opening; web check/build pass; playground/API verified locally for solve/refuse/repeat/human-act.

## 2026-12-16 (part 35) — Phase 3 baseline audit + core/shell v0.2 polish

- Ran baseline audit: trivy repo scan **0 vulnerabilities/secrets/misconfig**, lynis hardening index **62** (one vulnerable-packages warning + suggestions), backup integrity ok, independent Mac watchtower verified live tip seq 48, SSH password auth disabled, systemd exposure 1.6, live headers verified. Published in `docs/SHELL-AUDIT.md` + `docs/WATCHTOWER.md`; honest gaps remain (Bitcoin anchors pending, same-owner watchtower, SSH 22 open Anywhere, no third-party pen-test, package upgrades).
- Core v0.2: added linear inequality solving with exact boundary + witness proof (`3*x+2<11 → x<3`, `-2*x<=4 → x>=-2`); logic truth tables; confidence intervals; human-approved teaching registry `docs/teaching/approved-axioms.json` validated; teaching tests (25 core tests).
- Shell: cryptographic host + witness approval signatures for self-seal (`generateSealKeypair`, `signSealApproval`, `verifySealApproval`) + tests (10 shell tests); formal judgment schoolroom expanded to **23/23** with inequality case; `/core` playground includes inequality preset. Web check/build pass.

## 2026-12-16 (part 36) — Host security upgrades + seal runbook

- Upgraded all 22 upgradable host packages on artirfs-vps (including security updates; service healthy, 0 upgradable after). Added `/etc/fail2ban/jail.local` (bantime 1h, findtime 10m, maxretry 5, backend systemd; sshd enabled) + repo copy `ops/server/fail2ban-jail.local`; fail2ban sshd jail active. SSH password auth remains disabled, root without-password, pubkey yes; UFW 22 open Anywhere remains a documented follow-up.
- Added `docs/SEAL.md` self-seal runbook: host + independent witness Ed25519 approval message/signature flow, zeroize/unlink private keys/state, preserve public ledger/anchors/source, `.shell-sandbox` safety lock, honest limits.
