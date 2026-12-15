# EU — GDPR + Digital Services Act

*Official sources: [GDPR — EUR-Lex](https://eur-lex.europa.eu/eli/reg/2016/679/oj) · [DSA — EUR-Lex](https://eur-lex.europa.eu/eli/reg/2022/2065/oj) · status: reviewed*

## What GDPR means for artirfs

| Area | GDPR says | artirfs's answer |
|---|---|---|
| Lawful basis | Consent or legitimate interest | Consent at signup, purpose-bound |
| Age of consent | Art. 8: 13–16 depending on member state | Age gate per member state (needs geo/IP country at signup) |
| Data minimization | Collect only what's necessary | Name + email only; the vault is client-side ciphertext |
| Breach notification | 72h to the supervisory authority, Art. 33 | Incident log is public + ledger entry; notify DPA within window |
| Right to erasure | Art. 17 | Account deletion removes everything server-side; ledger keeps only the hash chain (no personal data in it) |
| Data portability | Art. 20 | Export of all user data in machine-readable form |
| Transfers outside the EEA | Art. 44–49 adequacy/SCCs | Server location is public; SCCs documented when applicable |
| Records of processing | Art. 30 | docs/compliance/rules.json is the public record |

## DSA specifics (platform duties)

- Transparency reports (Art. 15), notice-and-action for illegal content (Art. 16), complaint mechanisms (Art. 20).
- artirfs's answer: every action is already public (ledger, logs, incidents) — the DSA reporting is a formatting exercise on top of existing transparency.

## Open items

- Geo-detection for member-state age gates (Cloudflare `cf-ipcountry` header is available — to be wired).
- SCC documentation for EU→BR transfers (the server is in Brazil).
