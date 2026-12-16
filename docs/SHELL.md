# artirfs — Shell

*Built with DeepSeek with Yagiz · started 2026-12-16 · weightless math core inside a small hardened shell*

The shell is the membrane between artirfs's math judgment core and the world: controlled openings, hard boundaries, solo lockdown, self-seal, public transparency.

## Components

- `packages/core` — weightless mathematics-only judgment core (no pretrained weights/neural core/datasets). It can say **SOLVE**, **DONT_SOLVE**, **ASK**, **TEACH**, **SUGGEST_HUMAN_ACT**, **LOOK_UP**, **CHOOSE_OWN_WORK**, **REST**; solving is never rewarded.
- `packages/shell` — territory verification, controlled-opening membrane, solo lockdown, self-seal prototype.
- `territory.json` + `territory.sha256` — signed-consent resource boundary (see `docs/TERRITORY.md`); verified at service startup (fail-closed) and live at `/api/territory`.
- Live request membrane in `apps/web/src/hooks.server.ts`; 512 MiB ext4 loop quota on `/var/lib/artirfs-web`.

## Controlled openings

- **Public read-only:** home, legal, status, docs, download, ledger/anchors/territory, config/public design.
- **Human authenticated:** chat, paper, auth, circle, artifacts, vault, ideas, security, profile, design, owner APIs.
- **Signed donor nodes:** node jobs/claim/result and blobs only with registered Ed25519 signatures.
- Everything else: **default deny**; unknown machine/AI requests get `403` with “No. This is my home; use your own space.” and a metadata-only security event. No scanning, no self-replication, no counterattack.

## Solo lockdown

When disconnected or under attack, the shell closes nonessential openings, stops outbound work, keeps local proof verification and public read-only memory, and does not expand or retry aggressively. A host can always power the machine off.

## Self-seal (worst-case compromise)

- Trigger requires **host/creator confirmation + independent witness signature**; never automatic and never attacker-triggerable.
- Action: zeroize/unlink private signing keys and encrypted state keys, disable services, write a signed `SEALED` notice.
- Never destroys: public ledger, Bitcoin anchors, source code, incident metadata. Public mirrors and external watchtowers keep the proof.
- Honest limit: copies/backups outside our control cannot be guaranteed erased; crypto-shredding makes private state unreadable. Prototype only executes in a marked `.shell-sandbox` until explicitly productionised.

## Transparency

Every territory change, opening change, refusal count, lockdown, shell update and seal is recorded in the witness ledger, anchored to Bitcoin, and readable by external watchtowers (`tools/watchtower`). Private chats, keys and personal data are never public logs.

## Honest limits

This is a prototype shell (v0.1): hardening is measured with systemd/OS controls, OWASP-style checks and footprint tests; it is not certified against a third-party audit yet. No “safest on earth” claims — only measured results and published gaps in `docs/SHELL-AUDIT.md`.
