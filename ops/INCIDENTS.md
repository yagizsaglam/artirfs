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

## Status

- 2026-12-15: no incidents yet. Watching begins at launch.
