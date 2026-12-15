# artirfs — Cloudflare + launch checklist

*Built with DeepSeek with Yagiz*

Steps to take artirfs.com live, in order. The site works with Caddy + direct DNS first; Cloudflare goes on top for DDoS/bot protection and IP hiding (R16, launch plan).

## 1. Origin first (works without Cloudflare)

```bash
# on the server (once):
ufw allow 80/tcp
ufw allow 443/tcp
apt-get install -y debian-keyring debian-archive-keyring apt-transport-https
curl -1sLf 'https://dl.cloudflare.com/cloudflared-stable-linux-amd64.deb' -o /dev/null || true
curl -1sLf 'https://dlcaddy.artirfs.com' -o /dev/null || true
# caddy install:
apt-get install -y caddy   # or: curl https://getcaddy.com | bash -s personal
cp /opt/artirfs/ops/server/Caddyfile /etc/caddy/Caddyfile
systemctl enable --now caddy
systemctl reload caddy
```

DNS for artirfs.com must point to the server IP (already done per LOGS). Caddy fetches Let's Encrypt certificates automatically on first request.

## 2. Cloudflare on top

1. Create a Cloudflare account → Add site → `artirfs.com` (free plan is enough)
2. In DNS: create **A artirfs.com → server IP** and **CNAME www → artirfs.com**, both **proxied** (orange cloud). Cloudflare will then show two nameservers — change them at your registrar.
3. SSL/TLS → mode **Full (strict)** (Caddy already serves a valid cert)
4. Security → Bots: enable **Bot Fight Mode**
5. WAF → Rate limiting rule (free plan: WAF custom rule with rate limit):
   - `POST /api/auth/*` — 5 requests / 1 min per IP
6. Turnstile (for signup, R16): add a widget → get site + secret keys → put `TURNSTILE_SECRET_KEY` into `/etc/artirfs/env` on the server and re-run the installer.

### Before switching nameservers (learned from INC-001)

Export the full DNS zone from the registrar (Namecheap → Advanced DNS → Export) and compare EVERY record with what Cloudflare imported — subdomains like `whs` were missing after the switch. Any subdomain not on our VPS stays **DNS only**.

## 3. Lock the origin to Cloudflare (after DNS is proxied and working)

```bash
# allow HTTP/HTTPS only from Cloudflare IP ranges:
curl -s https://www.cloudflare.com/ips-v4 -o /tmp/cf4 && while read ip; do ufw allow from "$ip" to any port 80,443 proto tcp; done < /tmp/cf4
curl -s https://www.cloudflare.com/ips-v6 -o /tmp/cf6 && while read ip; do ufw allow from "$ip" to any port 80,443 proto tcp; done < /tmp/cf6
ufw delete allow 80/tcp; ufw delete allow 443/tcp   # remove open-to-world rules
```

Done 2026-12-16. Verified: direct IP times out, Cloudflare route 200, Caddy ACME renewal works through the proxy.

## 4. Resend (artirfs.com emails)

1. Resend account → add domain `artirfs.com` (DNS records they show → add in Cloudflare DNS) — done, domain verified (DKIM + SPF)
2. Create API key → put `RESEND_API_KEY` into `/etc/artirfs.env` → re-run installer — done 2026-12-16 (key typed by the creator, R15). API check: artirfs.com `verified`, sending enabled. Verification emails flow from no-reply@artirfs.com.

## 5. Load test before announcing (per launch plan)

```bash
k6 run tools/loadtest/artirfs.js -e BASE_URL=https://artirfs.com
```

Checks: home + healthz + ledger under load, vault returns 401 unauthenticated, sign-in rate limit kicks in.

Done 2026-12-16 (k6 v2.4.0 on Mac + VPS at `/opt/artirfs/bin`):
- External run (Mac): all 6 checks pass, 0 real failures. No latency threshold — intercontinental RTT makes the Mac run meaningless for latency.
- Capacity gate (run ON the server): `k6 run artirfs.js -e BASE_URL=https://artirfs.com -e LATENCY_GATE=1` — p(95)<800 required. Result: p(95)=3.29ms at 50 VUs, server ~100% idle.

## 6. Teacher defender wiring (INCIDENTS.md)

The defender watches: uptime, caddy access logs (`journalctl -u caddy`), fail2ban, rate-limit rejections, `ledger heartbeat-check --max-age 120`, Cloudflare WAF events. Any incident → contain → fix → log publicly in docs/INCIDENTS.md + ledger.

## 7. Witness node duties (R33)

- `/etc/artirfs/peers` lists the peer URLs the node syncs from (edit + `systemctl restart` not needed — cron reads it live)
- Hourly signed heartbeats land in the public ledger
- After a deploy: `ledger seal --key keys/node.key` on the server, then `ledger anchor` on the Mac
