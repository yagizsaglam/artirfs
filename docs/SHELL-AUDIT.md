# artirfs shell audit — v0.1 prototype

*Measured 2026-12-16 on the primary node · honest results, including gaps*

## What was built

- Territory manifest: `territory.json` + `territory.sha256` (verified live at `/api/territory`; SHA-256 matches).
- Shell package `packages/shell`: territory verification, membrane/opening policy, solo lockdown, self-seal prototype (sandbox-only, host + witness required), CLI + 9 tests.
- Core boundary rules in `packages/core`: territory/non-expansion/no-intrusion/no-self-replication/no-counterattack axioms + tests (20 core tests total).
- Hardened `artirfs-web.service`: sandboxing directives, empty capability set, resource caps, read-only system/home, only `/var/lib/artirfs-web` writable.
- External watchtower prototype `tools/watchtower/watchtower.mjs` + test (chain/anchor/rollback/fork/tamper detection).
- Qwen3 14B stopped + disabled, weights deleted (~19 GB freed), OLLAMA env removed, service archived from active runtime.

## Measured results

| Check | Before | After |
|---|---|---|
| `systemd-analyze security artirfs-web` | **8.7 EXPOSED** | **1.6 OK** ✅ |
| Capabilities | full set | empty (`CapabilityBoundingSet=`) ✅ |
| Filesystem | `ProtectSystem=no`, `ProtectHome=no` | `strict` + `ProtectHome=read-only`; only `/var/lib/artirfs-web` writable ✅ |
| Memory limit | unlimited | `MemoryHigh=192M`, `MemoryMax=256M` ✅ |
| Live app memory | ~60 MiB | **~40 MiB current / ~43 MiB peak** ✅ |
| Tasks | unlimited (38468) | 7 current / 128 max ✅ |
| CPU quota | unlimited | 1 core (12.5% of 8 cores) ✅ |
| App data disk | ~284 KiB | 284 KiB inside a **512 MiB ext4 loop image** mounted at `/var/lib/artirfs-web` (487.2 MiB usable; hard filesystem quota enforced) ✅ |
| Claimed RAM | — | 256 MiB = **0.806%** of 31 GiB (99.194% left unclaimed) ✅ |
| Claimed disk | — | 512 MiB = **0.129%** of 387 GiB (99.871% left empty) ✅ |
| Core + shell code size | — | ~164 KiB source |
| Shell unit tests | — | 9 passed ✅ |
| Core tests | — | 20 passed ✅ |
| Watchtower live verify | — | 45+ entries, anchors checked, issues: 0 ✅ |
| `pnpm audit --prod` | 0 known | 0 known ✅ |
| Public fingerprint headers | CSP/HSTS/nosniff/Referrer/Permissions | present ✅ |
| Live routes | — | `/`, `/status`, `/legal`, `/docs/CORE.md`, `/docs/TERRITORY.md`, `/docs/SHELL.md`, `/api/territory`, `/ledger.json`, `/healthz` all 200 ✅ |
| Live membrane | not wired | public pages/APIs 200; `/api/profile` 401 auth; `POST /api/unknown-machine` → 403 `{"error":"No. This is my home; use your own space.","boundary":"boundary-refusal"}` ✅ |
| Territory startup | not verified | hash verified at startup; fail-closed 503 on mismatch ✅ |

## Exposure / footprint

- Host: 8 cores, 31 GiB RAM, 387 GiB disk; current host usage 18 GiB (5%) after Qwen removal.
- Claimed by artirfs territory: **1 core, 256 MiB RAM max, 512 MiB writable disk**.
- **>99% of RAM and disk, and 7 of 8 cores, remain unclaimed/empty** for the host.
- Services listening: public 80/443 (Caddy), localhost 3000 (app), 22 (SSH, UFW/Cloudflare-restricted), internal Caddy admin 127.0.0.1:2019 and system resolver/host agent. No Qwen/Ollama port.
- Network default: deny; UFW active with Cloudflare ranges only for 80/443 + SSH; fail2ban sshd jail active.

## What passed

- Systemd sandboxing and capability removal (1.6 OK).
- Resource caps enforced; app stayed live at ~37 MiB under a 256 MiB limit.
- Territory hash + live endpoint validation.
- Public read-only openings; unknown machine/AI write gets boundary refusal (“No. This is my home; use your own space.”); human routes require auth; node routes require signed node keys (unit tests).
- Solo lockdown closes nonessential openings/outbound/expansion.
- Self-seal sandbox test: host+witness required, keys/state crypto-shredded, public ledger + source preserved, unmarked dirs refused.
- Watchtower test: detects rollback/fork/tamper/anchor mismatch.

## Honest gaps — not yet “industry-standard certified”

- **Not yet an independent third-party audit/pen-test.** Results are self-measured; no certification/ASVS/CIS audit claim.
- **No independent remote watchtower host yet** — watchtower runs from local/self-hosted tool; needs a second owner/node machine.
- **Bitcoin anchors are pending** (`anchors.json`: 2 entries, `txid: null`; OP_RETURN hex exists but not broadcast/confirmed on-chain yet).
- **Only one registered host/node** (`artirfs-vps`), so decentralization is still a path, not a fact; donor mirrors need other owners.
- **Shell membrane is now wired live** into `hooks.server.ts`: public read-only pages/APIs, auth endpoints, human-auth APIs, signed-node routes, admin-key routes; unknown writes receive boundary refusal + metadata security event; territory hash is verified at startup (fail-closed 503).
- **Disk quota enforced:** `/var/lib/artirfs-web` is a mounted 512 MiB ext4 loop filesystem; writes beyond it fail at the filesystem level; old directory kept at `/var/lib/artirfs-web.quota-old` as rollback.
- **Self-seal is a sandbox prototype**, not wired to production keys; production seal needs host + independent witness + recovery/escrow policy and legal review.
- **Node.js + dependencies** remain the largest code footprint (repo ~1.4 GB including build/node_modules); future pruning or a tiny native shell could shrink it further.
- **OWASP tooling gaps:** trivy, semgrep, gitleaks, osv-scanner, lynis not installed in this environment; ZAP/pen-test not run. `pnpm audit --prod` is clean, headers checked manually. k6 exists but full load run not repeated in this audit.
- **SSH 22** is open to Anywhere per UFW output (key-based recommended; consider Cloudflare-only/restrict source) and host agent `monarx-agent` listens locally; review/remove unnecessary host services.
- **Self-seal honest limit:** cannot erase backups/mirrors; crypto-shredding only removes local keys/state; public ledger preserved. No automatic or attacker-triggered seal.

## Verdict

For a v0.1 prototype: **strong OS-level hardening with a tiny claimed footprint** — service exposure dropped from 8.7 to 1.6, the shell uses ~37 MiB live RAM and claims <1% of RAM/disk while leaving >99% empty. It is **not** yet certified as industry-standard overall until independent audit, a real second host/watchtower, confirmed Bitcoin anchors, and production self-seal governance exist.

## Phase 3 baseline audit — 2026-12-16

### Tools run

| Check | Result | Notes |
|---|---|---|
| `trivy fs` v0.77.0 (vuln + secret + misconfig, HIGH/CRITICAL, ignore-unfixed) | **0 vulnerabilities, 0 secrets, 0 misconfig found** | Scanned repo/pnpm lock; skipped node_modules/build/data. |
| `lynis audit system` 3.0.9 | **Hardening index 62** | One warning: `PKGS-7392` vulnerable host packages; suggestions include apt upgrade, fail2ban jail.local, GRUB password, SSH hardening, systemd service hardening. |
| `systemd-analyze security artirfs-web` | **1.6 OK** | From 8.7 EXPOSED before hardening. |
| `pnpm audit --prod` | 0 known vulnerabilities | Clean. |
| Backup integrity | `pragma integrity_check` = **ok** | Pre-territory-quota backup tested. |
| Separate-machine watchtower (Mac → live VPS) | **ok, entries 48, tip seq 48, anchors checked, issues 0** | Same owner; independent different-owner host still missing. |
| Public headers (`curl -I https://artirfs.com/`) | CSP, HSTS, nosniff, Referrer-Policy, Permissions-Policy present | Verified live. |
| SSH config | password auth **no**, pubkey yes, root `without-password` | UFW SSH still open Anywhere (key-only); restrict source next. |
| Host security agent | `monarx-agent` active (provider security scanner) | Reviewed, left active; note as host provider dependency. |
| Formal judgment schoolroom | **23/23 passed** | All 8 options, linear eq + inequality + logic proof, no-solve-reward, boundaries. |
| Core/shell tests | **25 core + 10 shell + 3 watchtower/formal tests pass** | Fuzz/property tests included. |

### Still open (honest gaps)

- **Bitcoin anchors remain `pending`** (no txid; cannot broadcast without a funded wallet).
- **No different-owner independent watchtower host yet**; Mac run is separate hardware but same owner.
- ~~Lynis warning `PKGS-7392`~~: host packages upgraded via `apt-get update && apt-get -y upgrade` (0 upgradable after); fail2ban `jail.local` added (`ops/server/fail2ban-jail.local`) with 1h ban/10m window/5 retries.
- **UFW SSH 22 is allowed Anywhere** (key-only); restrict to admin IP(s) or bastion.
- **No third-party pen-test/ASVS/CIS certification**; trivy/semgrep/gitleaks/osv/lynis partly unavailable locally; ZAP/k6 full load not run in this pass.
- **Self-seal**: signature-based host + witness approvals now exist in tests; production deployment remains sandbox-only; no escrow/recovery ceremony yet. Runbook: `docs/SEAL.md`.
- **Single donor host** (1 node) — no real multi-owner decentralization yet.
- **Node.js repo footprint ~1.4 GB** incl. build/deps; runtime memory ~40 MiB/peak ~44 MiB; disk quota 512 MiB enforced.
- **No production disk-full injection drill**; backup restore tested only integrity, not full restore exercise.

## Red-team pass 1 — 2026-12-17

- Rules/harness: `docs/REDTEAM.md`, `tools/redteam/run.mjs`, guard tests 4/4; public summary `docs/REDTEAM-REPORT.md`.
- **Staging clone (migrated fresh DB, local node): 27/27 checks passed** — public/private openings, boundary refusal, fake admin/node headers, docs traversal, public-home lock/unauth mutation refusal, core proofs/refusals, malformed/huge core input, 429 rate limit, no 500s.
- **Live smoke (`https://artirfs.com`, public GET + one boundary-refusal probe): 10/10 passed** — headers, pages/docs, territory valid, ledger 50 entries/tip seq 50/0 issues, anchors readable, private GETs rejected, boundary refusal, public-home locked, fake admin key rejected.
- **Finding (low/consistency):** local `docs/witness/anchors.json` has 3 pending anchors (seq 5, 9, 19); live `/anchors.json` has 2 pending (seq 5, 9). Live is authoritative; reconcile local mirror separately. All anchors still `pending`/`txid: null`.
- **Finding (low):** production CSP `frame-ancestors` still allows localhost:8787 design-board origins; intentional local board hook, consider dropping in prod if unneeded.
- **Note:** rate-limit IP extraction trusts `cf-connecting-ip`/`x-forwarded-for`; production origin is Cloudflare-restricted by UFW, but direct-to-node staging can rotate headers. Keep origin unreachable directly; consider bucket-map cap.
- **Not covered yet:** authenticated account/2FA/CSRF/IDOR flows, logged-in design/CSS/model prompt-injection in browser, signed node result replay, independent pen-test/ASVS/CIS, ZAP/semgrep/gitleaks/osv/k6.
