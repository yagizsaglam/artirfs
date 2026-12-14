# artirfs Vault — Design Spec

*Built with DeepSeek with Yagiz · public before code*

The artirfs vault is a zero-knowledge password manager. This document is the complete design. It is public on purpose: anyone may attack this design before trusting it with anything.

## Principle (R29)

Nobody — not artirfs, not its creator, not the teacher — can read vault contents. Not by policy, by mathematics: the server only ever receives ciphertext, and the keys never leave the user's browser.

## Key hierarchy

```
master password ──Argon2id(65536 KiB, t=3, p=1)──▶ derived key   (browser only)
vault key        random 256-bit (libsodium)       (browser only)
vault key ──crypto_secretbox (XSalsa20-Poly1305)──▶ wrapped key  (sent to server)
entry JSON ──XChaCha20-Poly1305 (libsodium)──────▶ ciphertext   (sent to server)
```

- Salt for Argon2id: random 16 bytes, stored per user alongside the wrapped key
- Each entry gets a fresh random nonce; no nonce reuse by construction
- `packages/crypto` is the only place crypto lives; everything else is dumb storage

## Server-side data model (all opaque)

| Field | Contents |
|---|---|
| vault.createdAt | timestamp |
| vault.wrappedKey | `nonce + secretbox(vaultKey)` |
| vault.salt | Argon2id salt |
| entries[] | id, createdAt, updatedAt, `ciphertext` (name, username, password, notes, totpSeed encrypted as one JSON) |

The server cannot even see entry names. A fully hacked server yields ciphertext only.

## Flows

**Create vault**: user sets master password → browser derives key, generates vault key, wraps it → POST wrapped key + salt. Password strength checked locally; breached-password check via HIBP k-anonymity (SHA-1 prefix only leaves the device).

**Unlock**: master password → derive → unwrap vault key → entries decrypted into page memory only. Nothing written to disk, sessionStorage, or the server. Auto-lock on tab close, and after 5 minutes of inactivity.

**Forgotten master password**: the vault is gone. That is the honest price of zero-knowledge. Recovery phrases are intentionally not implemented — they are a backdoor vector.

## Account layer

- Signup: open, with Turnstile (bot protection) + real email verification from artirfs.com
- Password hashing for the ACCOUNT (not the vault): Argon2id
- **TOTP 2FA required to unlock the vault** (R31)
- Rate limits on sign-in/sign-up/2FA paths

## Breach checking

`checkBreach()` sends only the first 5 SHA-1 hex characters to api.pwnedpasswords.com (k-anonymity). Full hashes never leave the device.

## Threats this design defeats

- Server compromise → ciphertext only
- Database leak → ciphertext only
- artirfs itself → cannot decrypt, by construction (no keys exist server-side)
- Replay of stored data → XChaCha20-Poly1305 integrity check rejects tampering
- Nonce reuse → impossible by construction (fresh random nonce per entry)

## Threats that remain (honest)

- Malicious JS injected into the page (mitigated: strict CSP, zero third-party scripts, SRI)
- Keyloggers on the user's own device (no web system can stop these)
- Master password forgotten (data gone by design)

## Audit plan

- Unit + fuzz tests in packages/crypto
- artirfs's agent runs semgrep/trivy on the vault code continuously, logs publicly
- Staged trust: the design is public from day one so the world can attack it
