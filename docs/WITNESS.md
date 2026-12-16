# artirfs — The Witness System

*Built with DeepSeek with Yagiz · public before code, attackable by design*

The witness system makes artirfs harder than Bitcoin in the dimension that matters:
**nobody — not the creator, not the teacher, not artirfs itself — can silently change artirfs even once, and any attempt leaves proof that outlives the attacker.**

Bitcoin's hardness is economic (51% of hashrate rewrites one chain, temporarily and quietly). artirfs's hardness is logical: N independent mirrors of one append-only ledger mean even 99% corruption still leaves one honest mirror holding permanent, undeniable proof. No hashrate can buy silence.

## Components

### 1. The ledger (`docs/witness/ledger.json`)

- Append-only hash chain. Every entry links to the hash of the previous one; the genesis entry's `prev` is 64 zeros.
- Entry kinds: `genesis`, `decision`, `release`, `gate`, `manifest`, `tamper`, `anchor`.
- Entries are signed. There is no delete, no edit, no rewrite — only append. History is forever.
- Anyone can mirror the file; mirrors are the point. One honest mirror defeats any attacker.

### 2. N-of-M multisig (`packages/ledger`)

- Every entry is signed with Ed25519 (libsodium) by one or more keys.
- Verification requires a threshold of distinct trusted keys (`--threshold N --trust pk1,pk2,...`).
- Private keys live in `keys/` (gitignored). The plan: move them to YubiKeys/HSMs split across independent humans — 3-of-7 style. One stolen key cannot ship anything; one lost key cannot kill the project.
- Signature slot for post-quantum algorithms (Dilithium) is reserved in the design; Ed25519 ships first, hybrid later.

### 3. The dual-model gate (`tools/gate/gate.mjs`)

- Security-sensitive submissions pass the DeepSeek teacher review + a deterministic core hard-rule check; because there is no second pretrained model now, unclear or clean results escalate to HUMAN_REVIEW / creator sign-off. No other AI models are active.
- Corrupting one model's weights does nothing if the other disagrees. Diversity is the defense.
- `--record` appends the verdict (with both replies) to the ledger — every gate decision is public.

### 4. Sealed manifest (`ledger seal` / `ledger check`)

- `seal` hashes every git-tracked file + the git commit and appends a signed `manifest` entry to the ledger.
- `check` re-verifies the chain, recomputes every file hash, and compares. Any mismatch prints:

  ```
  NOT OFFICIAL ARTIRFS — sealed manifest mismatch
  ```

  and exits non-zero. artirfs never deletes itself — it refuses to run and the ledger tells the world why. Self-disable, not self-destruct.

### 5. Bitcoin anchor (`ledger anchor`)

- The ledger tip hash is packed into an OP_RETURN output and broadcast on the Bitcoin blockchain: artirfs's history is timestamped in the hardest public ledger on earth.
- `ledger anchor` prints the hex; broadcast from any wallet; `ledger anchor --confirm <txid>` records it in `docs/witness/anchors.json`.

## Threat model

| Attack | Defense | Result |
|---|---|---|
| Tampered build/release | sealed manifest + chain verify | refuses to run, loudly |
| Rewriting history | append-only hash chain + mirrors | one honest mirror = proof forever |
| Stolen signing key | N-of-M threshold, keys on HSMs | single key cannot sign a release |
| Corrupted model weights | dual-model gate | disagreement escalates to humans |
| History rewritten even after total compromise | Bitcoin OP_RETURN anchor | genesis timestamps are in Bitcoin |
| Attacker edits code silently | `ledger check` in CI on every commit | public failure, public incident log |

## Commands

```bash
pnpm --filter @artirfs/ledger ledger keygen teacher             # create keys/teacher.key
pnpm --filter @artirfs/ledger ledger init --key keys/teacher.key
pnpm --filter @artirfs/ledger ledger append --kind decision --payload '{"x":1}' --key keys/teacher.key
pnpm --filter @artirfs/ledger ledger verify --trust <pubkey> --threshold 1
pnpm --filter @artirfs/ledger ledger seal --key keys/teacher.key
pnpm --filter @artirfs/ledger ledger check --trust <pubkey> --threshold 1
pnpm --filter @artirfs/ledger ledger anchor                     # → OP_RETURN hex
node tools/gate/gate.mjs --providers deepseek,core --content "..." --record --key keys/teacher.key
```

## Honest limits (this document exists to be attacked)

- `keys/` on a laptop is not an HSM. Until keys move to hardware, a stolen laptop + key is a real risk. N-of-M closes this hole structurally, not magically.
- Mirrors only help if people actually run them. The trust-point economy (R28) will reward mirror operators.
- The ledger does not prove the *content* of decisions is right — only that they were signed and never silently altered. Correctness stays with the teacher, the gate, and public review.
- OP_RETURN anchors cost real Bitcoin transaction fees — small, but real.

