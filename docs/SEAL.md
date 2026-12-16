# artirfs — self-seal runbook (prototype policy)

*Worst-case compromise response: seal the home, crypto-shred private state, preserve public proof.*

## Triggers (never attacker-controlled)

Self-seal requires **host/creator confirmation AND an independent witness signature**. No automatic trigger, no remote kill-switch, no code path that lets an attacker cause a seal. If evidence of compromise is found, the host and witness review it out-of-band, then approve.

Approval message: `artirfs-self-seal:v1:<absolute territory dir>:<reason>`

- `generateSealKeypair()` → host/witness Ed25519 keypairs
- `signSealApproval(privateKeyPem, dir, reason)`
- `verifySealApproval(publicKeyPem, dir, reason, signature)`

## What is destroyed

- `keys/` — private signing keys.
- `state/` — encrypted-state keys / local secret files.
- Files are overwritten with zeros and unlinked; services disabled; `SEALED.json` written.

## What is preserved

- `public/ledger.json` + Bitcoin anchors + signed checkpoints.
- Source code and incident metadata (outside sealed territory).
- External mirrors/watchtowers continue proving what happened.

## Honest limit

Copies/backups outside the host cannot be guaranteed erased. SSD/cloud secure-erase is not absolute; crypto-shredding (destroying keys) is the real mechanism. Never claim “deleted everywhere”. Public ledger/source are never destroyed.

## Prototype safety lock

`selfSeal` refuses to execute unless the target directory contains `.shell-sandbox`; production wiring requires a future explicit host + witness key ceremony, escrow/recovery policy, and legal review. Tests cover missing confirmations, wrong signatures, wrong path/reason, unmarked directory, and successful sandbox shred.
