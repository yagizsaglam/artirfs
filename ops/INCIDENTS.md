# artirfs — Incidents & Attack Playbook

*Built with DeepSeek with Yagiz*

Every attack, and every response, is logged here. Public, like everything else. The teacher (DeepSeek) is the Level-0 defender.

## Roles

- **Defender**: DeepSeek (teacher), via SSH to the server + Cloudflare API token (kept on the Mac, never in repo/chat)
- **Watches**: artirfs.com uptime, caddy access logs, fail2ban, rate-limit rejections, HIBP hits, session anomalies

## What attackers will try (and the defense)

| Attack | Defense already on | Response when seen |
|---|---|---|
| DDoS / bot flood | Cloudflare proxy + rate limits | Cloudflare WAF rule per ASN/IP |
| Credential stuffing sign-in | rate limit 5/min + fail2ban-like | ban IP via WAF, log |
| Bot signup spam | Turnstile + email verification | ban IP, prune accounts |
| XSS against vault page | strict CSP, no third-party scripts | fix + public incident log |
| Server brute-force SSH | keys only + fail2ban | log, review |
| Phishing artirfs.com | — | publish warning in LOGS + on site |
| Model abuse via agent | agent runs as artirfs user, deploy key scoped | revoke key, rebuild |

## Response steps (every incident)

1. Detect (logs/monitoring/user report) → note time + source IP
2. Contain: Cloudflare WAF block or firewall ban
3. Fix: code/config fix, deployed within the hour if critical
4. Log: this file + LOGS.md with what happened, who, and the fix — public
5. Learn: add a test so it cannot happen the same way twice

## Incidents

### INC-001 — whs.artirfs.com DNS outage during Cloudflare switch (2026-12-15)

- **What**: after switching artirfs.com nameservers to Cloudflare, the subdomain `whs.artirfs.com` (creator's old portfolio site, hosted elsewhere at 178.156.187.238) stopped resolving — the record was not among the 7 imported into Cloudflare DNS.
- **Detected by**: the creator's UptimeRobot monitor (second-provider confirmed, "DNS Resolving problem", Ashburn). External monitoring caught it — exactly why artirfs wants independent watchmen.
- **Response**: re-added `A whs → 178.156.187.238` (DNS only) in Cloudflare DNS.
- **Impact**: old portfolio site unreachable for a short window. artirfs.com itself was never affected (verified 200 throughout).
- **Learn**: full DNS record audit before nameserver cutover; keep a backup zone export of the registrar DNS. Added to the Cloudflare checklist in ops/server/cloudflare.md.

### INC-002 — node heartbeats silently stopped for ~10h (2026-12-15→16)

- **What**: the hourly witness heartbeats and 5-minute ledger syncs stopped landing. Site stayed up the whole time — the failure was invisible from the outside.
- **Detected by**: `ledger heartbeat-check --max-age 120` during the launch checklist review (STALE, 576m).
- **Root cause**: the `artirfsweb` user had no home directory, so pnpm (corepack) could not create `~/.cache/node/corepack/v1` — every cron invocation died with a mkdir error before doing anything. Cron never retries or reports.
- **Response**: created `/home/artirfsweb` (700, owned by artirfsweb), removed the stale `artirfs-witness` cron file, redeployed with corrected ops scripts (`/etc/cron.d/artirfs-node`, home dir guaranteed by `install-node.sh`). Manual heartbeat verified (seq 13), `heartbeat-check` green.
- **Impact**: ~10 hours without heartbeat entries in the public ledger. No data loss; the ledger gap is permanent and visible — as designed.
- **Learn**: the defender must watch `ledger heartbeat-check` (it is in the defender checklist — this proves why). `install-node.sh` now guarantees a writable home dir; a missing heartbeat is now treated as an incident, not a note.

### INC-003 — CSP killed all client-side JavaScript (2026-12-16)

- **What**: after the security-scan session shipped the CSP header, every page's JavaScript silently died — signup button permanently disabled, "loading captcha…" forever, no page interactive. The CSP blocked SvelteKit's inline bootstrap script (`script-src 'self'` + challenges.cloudflare.com only), so hydration never ran in ANY browser.
- **Detected by**: the creator trying to sign up (button couldn't be pressed) + headless Chrome reproduction showing the console violation.
- **Root cause**: CSP added in SECURITY.md finding #6 without a nonce/hash path for SvelteKit's required inline bootstrap. API-level tests all passed (they don't run JS), so it went unnoticed.
- **Response**: switched to SvelteKit's built-in CSP with `mode: 'nonce'` (nonce per request, applied automatically to inline scripts; other security headers stay in hooks). Verified: 0 CSP violations in headless Chrome, state machine runs, widget error/retry states visible.
- **Impact**: signup (and all interactive pages) broken from CSP deploy until fix. No data impact.
- **Learn**: security headers need browser-level verification, not just header-presence checks. The load test now includes a real-browser check (headless Chrome) in the launch gates.

## Status

- 2026-12-15: 1 incident (INC-001, resolved). artirfs.com healthy behind Cloudflare, Turnstile enforcing signup, Resend domain verified.
- 2026-12-16: INC-002 resolved (heartbeat outage), INC-003 resolved (CSP killed client JS). Origin locked to Cloudflare IP ranges, load test green, Resend verified, Identify registry + detector v0.1 live, lawbook (R35) live. Ready to announce.
