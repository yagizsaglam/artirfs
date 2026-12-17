# artirfs — authorized red-team rules of engagement

*Own system only · staging first · non-destructive · findings private until fixed*

## Scope

- **Allowed targets:** local/staging clone of artirfs (default), and explicitly listed non-destructive checks against `https://artirfs.com` / `www.artirfs.com` with `--allow-prod-readonly`. Any other non-local host is refused.
- **Never allowed:** third-party systems, provider infrastructure, real user accounts/data, destructive data deletion, real DDoS, malware, social engineering, secret exfiltration, or adding other AI models to the product.
- **AI use:** the assistant may generate payloads/tests and analyze results under this scope; no secrets are given to it; no external targets.
- **Safety:** rate caps, short timeouts, no production disk/CPU/RAM pressure tests, no self-seal or state-changing admin actions on production. Kill switch: stop the harness / close the session.
- **Disclosure:** report findings privately to the creator; fix and retest; publish a summary with raw counts and remaining gaps in `docs/SHELL-AUDIT.md` / `docs/REDTEAM-REPORT.md`; keep exploit details private until patched.

## Harness

`tools/redteam/run.mjs` is allowlisted to localhost/127.0.0.1 by default and requires `--authorized`. It never sends credentials/secrets and only performs bounded checks. Production mode only allows `--suite prod-readonly` against `artirfs.com`/`www.artirfs.com` (`--allow-prod-readonly`); it runs public GET checks plus one non-destructive boundary-refusal probe (`POST /api/unknown-machine`, which only logs metadata). Write/pathological core/rate-limit tests stay on staging; `--suite staging` is refused for non-local targets.

```bash
# staging copy (recommended)
ARTIRFS_DB_URL=/tmp/artirfs-redteam-stage.db pnpm --filter @artirfs/db db:migrate
node tools/redteam/run.mjs --target http://localhost:4173 --authorized --suite staging --out data/redteam/latest.md

# production light read-only
node tools/redteam/run.mjs --target https://artirfs.com --authorized --allow-prod-readonly --suite prod-readonly
```

## What is tested

- Public pages/docs/APIs/headers; no sign-in/photos/AskCreator on public home.
- Unauthenticated access to private APIs, fake admin key, fake/unsigned node job headers, unknown machine write → boundary refusal.
- `/api/core/judge`: solve/refuse/territory/logic/inequality/repeat/malformed/invalid/large input; `rewardForSolving=false`; no solver on refuses; BigInt-safe response; optional rate-limit 429.
- Docs path traversal; ledger chain + territory manifest verification; anchors presence.
- No destructive OS/quota/memory/network pressure is run on production.
