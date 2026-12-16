# SECURITY.md

*Built with DeepSeek with Yagiz · first real scan 2026-12-15*

Every scan and finding gets logged here. Public, like everything else.

## 2026-12-15 — First self-scan

Tools: `pnpm audit` (all dependencies), secret scan (ripgrep patterns over the repo), code review of the vault key flow.

### Findings found — and fixed same day

1. **HIGH — drizzle-orm SQL injection via improperly escaped identifiers** (GHSA-gpj5-g38j-94v9, <0.45.2)
   - Severity: HIGH
   - Fix: upgraded drizzle-orm to 0.45.4 in `apps/web` and `packages/db`. Verified `pnpm audit` = 0 vulnerabilities.

2. **CRITICAL — tinypool prototype-pollution RCE via vitest** (GHSA-5gmw-xhrv-c9v3, GHSA-85c8-ppgw-ccpr, <=2.1.0/<2.1.2)
   - Severity: CRITICAL (dev tooling, not production path)
   - Fix: vitest 5.1.2 + tinypool >=2.1.2 via overrides in pnpm-workspace.yaml. All 8 crypto tests still pass.

3. **MODERATE — vitest @vitest/mocker path traversal + code injection** (GHSA-82fw-gwwq-j7x9, GHSA-qxg6-89mg-rqv8)
   - Severity: MODERATE (dev tooling)
   - Fix: vitest 5.1.2 (>=4.1.12 required).

4. **MODERATE — esbuild dev-server cross-origin request leak** (GHSA-67mh-4wv8-2f99, <=0.24.2)
   - Severity: MODERATE (dev server only)
   - Fix: esbuild >=0.25.0 override (also for the deprecated @esbuild-kit chain under drizzle-kit).

5. **HIGH — vault unlock key-flow bug (code review)**
   - Severity: HIGH
   - What: entries are encrypted with a random vault key, but `unlock()` decrypted with the Argon2id-derived master key directly and never opened the wrapped key — unlock would have failed on real data, and saved entries would have mixed key material.
   - Fix: `GET /api/vault` now returns `wrappedKey`; `unlock()` derives the master key, unwraps the real vault key with `openVaultKey()`, decrypts entries with it, and fails cleanly on a wrong master password. Wrong-password detection is now cryptographic, not "0 entries".

6. **MEDIUM — missing CSP and security headers**
   - Severity: MEDIUM
   - What: no Content-Security-Policy, HSTS, X-Frame-Options, Referrer-Policy, X-Content-Type-Options or Permissions-Policy on any response. `docs/VAULT.md` cited strict CSP as the XSS mitigation, but none existed.
   - Fix: all set in `apps/web/src/hooks.server.ts`. CSP: default-src 'self', script-src 'self' + Cloudflare challenges (Turnstile), connect-src + pwnedpasswords, object-src 'none', frame-ancestors 'none'. No unsafe-inline for scripts.

7. **LOW — password generator modulo bias**
   - Severity: LOW
   - What: `generate()` used `byte % chars.length` (69 chars), biasing the first 49 byte values.
   - Fix: rejection sampling (skip bytes >= 256 - (256 % 69)).

### Checks that came back clean

- Secret scan: no private keys, API keys, bearer tokens, or passwords committed anywhere in the repo (excluding pnpm-lock.yaml, build output, images).
- `packages/crypto`: all 8 unit tests pass (derivation, seal/open, wrong-key rejection, tamper rejection, breach check).
- `svelte-check`: 0 errors, 0 warnings. Production build passes.
- `pnpm audit`: 0 known vulnerabilities after the fixes above.

### Honest remaining notes

- Turnstile is wired server-side and the signup widget is live on the page; server rejects signup without a valid CAPTCHA token (proven live: `{"message":"Missing CAPTCHA response"}`).
- Deprecated transitive packages remain under drizzle-kit (dev-time only): @esbuild-kit/core-utils, @esbuild-kit/esm-loader, prebuild-install. Watched; removable when drizzle-kit drops the esm-loader chain.
- HIBP breach check sends the SHA-1 prefix to api.pwnedpasswords.com — by design (k-anonymity), documented in R32.
- Vault backups are ciphertext-only; the backup files themselves are not encrypted at rest (chmod 600). Contents remain unreadable without the master password.
- better-auth `trustedProxies` should be reviewed once Cloudflare + Caddy are in front (IP headers from Cloudflare are trusted via `cf-connecting-ip` only when the request comes from a trusted proxy).

## Tools used

- `pnpm audit` — dependency vulnerabilities
- ripgrep secret-scan patterns — credentials in the repo
- code review — vault key hierarchy vs. spec (docs/VAULT.md)
- `pnpm --filter @artirfs/crypto test`, `pnpm --filter web check`, `pnpm --filter web build`

## Continuous (R33)

- `pnpm --filter @artirfs/ledger ledger check` — hash chain + N-of-M multisig + sealed-manifest verification; prints NOT OFFICIAL ARTIRFS and refuses on tamper. See docs/WITNESS.md.
- `node tools/gate/gate.mjs` — DeepSeek teacher review + deterministic core hard-rule check; unclear/clean results escalate to human/creator approval (no second pretrained judge after the weightless-core pivot). Every verdict can be recorded in the ledger.
- `node tools/watchtower/watchtower.mjs --source https://artirfs.com` — external chain/anchor/rollback/tamper verifier.
- Shell hardening/audit results: [docs/SHELL-AUDIT.md](SHELL-AUDIT.md).
