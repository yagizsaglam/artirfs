# artirfs watchtower

*Read-only external verifier for the public ledger and anchors*

The watchtower never writes to artirfs. It fetches `/ledger.json` and `/anchors.json`, verifies the hash chain and signatures, checks anchors against entry hashes, detects rollback/fork/tamper, and saves its last-seen tip locally.

## Run

```bash
# one-shot check (from any other machine / different owner ideally)
node tools/watchtower/watchtower.mjs --source https://artirfs.com --state data/watchtower/state.json
# optional trusted key enforcement
node tools/watchtower/watchtower.mjs --source https://artirfs.com --trust <pubkey,...> --threshold 1
```

Exit code 0 = chain good; 1 = issue detected (rollback, fork, anchor mismatch, invalid chain/signature).

## Independent-host cron/launchd example

```cron
*/10 * * * * cd /path/to/artirfs && node tools/watchtower/watchtower.mjs --source https://artirfs.com --state /var/lib/watchtower/state.json >> /var/log/artirfs-watchtower.log 2>&1
```

## Proven runs

- 2026-12-16: local Mac as a separate machine from the VPS verified the live ledger at tip seq 48 with anchors checked, issues: 0. (Same owner still — a second independent owner/host is the next step.)
- Tests: `node --test tools/watchtower/watchtower.test.mjs` covers valid chain, rollback, fork, tamper and anchor mismatch.

## Honest limits

- Same-owner watchtower is weaker than a different-owner mirror. The plan is multiple independent people running it.
- Bitcoin anchors are still `pending` in `anchors.json` (OP_RETURN hex exists; no confirmed txid yet — broadcasting needs a funded wallet).
