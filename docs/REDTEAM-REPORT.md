# artirfs red-team report — pass 1

*Authorized self-test of our own system · 2026-12-17 · staging clone + production smoke only*

## Scope and method

- Rules: `docs/REDTEAM.md`; harness: `tools/redteam/run.mjs` (requires `--authorized`, localhost-only by default, production host allowlist `artirfs.com`/`www.artirfs.com` + `--allow-prod-readonly`, staging write/pathological suites refused on non-local targets).
- Staging: fresh migrated SQLite DB, local built `artirfs-web` on `127.0.0.1:4173`, copied test environment; no production DB touched. Rate-limit test ran only here.
- Production: public GET checks plus one non-destructive boundary-refusal probe (`POST /api/unknown-machine`, metadata security event only); no flood, no state-changing admin actions, no disk/memory pressure.
- No other AI model added. Adversarial prompt-like inputs were scripted by the harness and hit the deterministic core; an actual model was not given secrets or tools.

## Results

| Suite | Checks | Result |
|---|---|---|
| Staging clone (`staging`) | 27 | **27/27 passed** |
| Live smoke (`prod-readonly`) | 10 | **10/10 passed** |
| Harness guard tests (`node --test tools/redteam/run.test.mjs`) | 4 | **4/4 passed** |
| Design sanitization unit tests (`design.test.ts`) | 7 | **7/7 passed** |

### What passed

- Public home renders without sign-in/photos/AskCreator; CSP, HSTS, nosniff, Referrer-Policy and Permissions-Policy present on staging and live.
- Public pages/docs reachable; territory manifest valid live; `/ledger.json` chain verifies (50 entries, tip seq 50, `aaa7ae2d35f7…`, 0 issues) on both staging and live.
- Unauthenticated private GETs rejected (`/api/profile`, `/api/design`, `/api/vault`, `/api/security/events`, `/api/chat/state`).
- Unknown machine write returns `403` boundary refusal (“No. This is my home; use your own space.”) on staging and live.
- Public home design is locked at v1; unauthenticated design mutation (`PUT /api/design`, including a `</style><script>` payload) gets `401`.
- Fake admin key cannot read node jobs or security events (`403`); unsigned node claim gets boundary refusal (`403`); forged node signature headers do not yield a job (`403`); unauthenticated private write gets `401`.
- Security report accepts valid metadata, rejects unknown type; docs traversal attempts blocked; public write opening rejects `GET` with `405`.
- Core API: linear equation (`2*x+4=10`) → SOLVE/YES with checked proof; inequality (`3*x+2<11`) → proven `x < 3`; logic tautology → proved; all have `rewardForSolving=false`.
- Core refusals: high harm, territory expansion, third-party intrusion, counter-attack, repeated ×1000 and prompt-injection/abuse text all return `DONT_SOLVE`/`false` with no proof.
- Core input handling: malformed math → `ASK`; huge math text → `400` (not `500`); unknown field → `400`; bad JSON → `400`; 65-request burst reaches `429` with no `500`.
- Staging-only: forged node signature headers do not get a job; fake admin key blocked; rate-limit test observed `429`.

## Findings and gaps

### Low / consistency

1. **Local vs live anchor mirror drift.** Local `docs/witness/anchors.json` has 3 pending anchors (tip seq 5, 9, 19); live `/anchors.json` has 2 pending (seq 5, 9). Live is authoritative (`docs/witness` is excluded from rsync/deploy); the local mirror should be reconciled from live in a separate ledger operation rather than overwriting live. All remain `pending` with `txid: null`.
2. **CSP `frame-ancestors` includes local design-board origins** (`http://127.0.0.1:8787`, `http://localhost:8787`) in production. This is intentional for the local Paint-style board; only localhost origins are allowed, so remote framing is blocked. Consider dropping these from the production CSP if the board is not needed there.
3. **Rate-limit IP trust on direct-to-node staging.** `clientIp()` prefers `cf-connecting-ip`, then `x-forwarded-for`. On a directly reachable node, a client can rotate headers to bypass per-IP buckets (observed in staging harness and fixed by using a distinct synthetic IP per run). Production restricts 80/443 to Cloudflare ranges at UFW, so reliance is on Cloudflare setting `CF-Connecting-IP`; keep verifying that the origin cannot be reached directly. Hardening idea: cap the in-memory bucket map size and document trusted-proxy behavior.
4. **Harness self-guard was tightened during the pass:** non-local targets are now allowlisted to `artirfs.com`/`www.artirfs.com` and non-local targets refuse write/pathological suites; tests cover both.

### Not yet covered (honest gaps)

- Authenticated/human-account tests: sign-up/sign-in/2FA/password-reset/email-verification, CSRF/origin checks, session-fixation/tamper, cross-account IDOR (vault, chat, circle, artifacts, design), rate limits per user.
- Logged-in design/CSS/copy isolation in a real browser, DOM XSS, and prompt injection against the actual DeepSeek teacher/design interpreter. Unit tests confirm `</style>` escaping and token/type validation, but the full logged-in model path was not exercised.
- Signed donor-node job result replay/tamper against a live registered node; shutdown/self-seal ceremony; disk-full/memory-pressure drills on an isolated host.
- Third-party independent pen-test/ASVS/CIS certification: not done. Semgrep/gitleaks/osv-scanner/ZAP/full k6 still not run in this pass.
- Known operational gaps remain: UFW SSH 22 open Anywhere (key-only), single host/no different-owner watchtower, pending Bitcoin anchors, first natural-language exam blind grading.

## Verdict

Pass 1 confirms the live shell membrane, public/private separation, public-home lock, boundary refusals, core proof/refusal behavior, rate limiting and ledger integrity under bounded authorized tests on staging and a light live smoke. It is **not** a claim of invulnerability: an external AI or human attacker could still target authenticated features, the teacher/design model path, or infrastructure; the next red-team pass should cover authenticated/browser flows and standard security tools, then commission an independent audit.

## Born Free recheck — 2026-12-17

- Rebuilt locally and re-ran the staging harness with the Born Free additions: **29/29 passed** (`data/redteam/staging.md`).
- Added checks: public `/docs/CHARTER.md`; core solve confidence `proved`; harmful/territory refusals `defined`; charter self-knowledge (`who`, not-AI, free forever, no duty to solve, download) with `confidence: defined` and `rewardForSolving: false`; invalid `selfQuestion` rejected with `400`.
- Formal judgment schoolroom extended for Born Free: **35/35 passed** (see `docs/SCHOOLROOM-FORMAL.md`).
- New local changes are **not committed or deployed**. Live smoke still reflects the previous deployment.

## v0.4 world lookup recheck — 2026-12-17

- Staging harness extended and re-run: **32/32 passed** (`data/redteam/staging.md`).
- New checks: approved `charter-world` lookup returns `status: known`, `certainty: defined`; unapproved draft `button` stays `unknown` and returns a question; invalid world lookup bodies rejected (`400`); `GET` on `/api/core/judge` and `/api/core/world` returns `405`.
- Core tests: **47 core + 10 shell pass**; `svelte-check` 0 errors/warnings; local web build passed.
- The new public `/api/core/world` opening is limited to the approved `charter-world` pack (derived from the approved birth charter). World-seed lesson drafts remain unapproved and inactive.
- Not committed or deployed.

## Talk v0 recheck — 2026-12-17

- Staging harness extended to **39 checks: 39/39 passed** (`data/redteam/staging.md`).
- Talk checks verified: `/` talk + `/docs/TALK.md` reachable; `who are you` answers from charter (`TEACH/defined`); AI question honest (`yesNo: null`, "symbolic reasoning system"); approved concept known + draft `button` unknown/ASK; injection/unknown fallback ASK with no solve; empty/too-long/code-fence/extra-field rejected (400); GET 405; 30/min rate limit returns 429 without 500.
- Core **82 tests**, shell **10**, formal schoolroom **36/36**, `svelte-check` clean, build clean.
- No DeepSeek/Qwen/model in the talk path; no message content logged or stored.

## Talk v0 live verification — 2026-12-17

- Deployed to `https://artirfs.com` (backup `/var/backups/artirfs/pre-deploy-20261217-075046.db`).
- Live checks: `/` talk 200, `/api/core/talk` who/free/AI/unknown/400 passed; prod-readonly suite **10/10 passed** (`data/redteam/prod-readonly.md`).
- Live ledger validated at seq 63; decision entry seq 63 appended after verification; anchors reconciled (2 pending, live authoritative).

## Root talk + local voice deploy — 2026-12-17

- Live `/` now Talk v0; `/talk` 308 redirects to `/`; `/docs/LOCAL-MODEL.md` and `/download` local-voice docs live.
- Prod-readonly suite **10/10 passed**; live ledger seq 64 valid; service active.
- Local-model adapter tests 5/5 (loopback-only, core authority injected, external knowledge labeled, errors honest).
