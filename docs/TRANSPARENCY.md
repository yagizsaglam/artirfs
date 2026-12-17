# artirfs — Transparency (license audit)

*Built with DeepSeek with Yagiz*

Every piece of software artirfs uses, with its license. Updated whenever something new is added. Rule R10/R14: only open, free-to-use licenses. Tools may be *run* but not *embedded* if GPL-family.

## Core stack

| Piece | License | Used as |
|---|---|---|
| artirfs math judgment core (own code) | MIT | artirfs's mind: weightless proof kernel + judgement rules; no pretrained weights |
| Qwen3 14B (Alibaba) | Apache-2.0 | optional local voice only (R58); not active on server / never the governing mind; not bundled |
| Ollama / llama.cpp | MIT | optional local model runtime on a person's own machine; not required by the core |
| opencode | MIT | agent harness (artirfs's hands) |
| SvelteKit | MIT | web framework |
| TypeScript | Apache-2.0 | language |
| pnpm | MIT | package manager |
| SQLite | public domain | database |
| better-sqlite3 | MIT | SQLite driver |
| Drizzle ORM | Apache-2.0 | schema/migrations |
| better-auth | MIT | auth (passwords, passkeys later) |
| libsodium / libsodium-wrappers | ISC | E2E encryption (X25519, XChaCha20-Poly1305) |
| Argon2id (via argon2) | MIT / CC0 | password hashing |
| zod | MIT | validation |
| Tailwind CSS | MIT | UI |

## Security & quality tools (run on the server)

| Piece | License | Used as |
|---|---|---|
| trivy | Apache-2.0 | vulnerability scan |
| gitleaks | MIT | secret scanning |
| semgrep | LGPL-2.1 | static analysis (run as tool, not embedded) |
| osv-scanner | Apache-2.0 | dependency audit |
| lynis | GPL-3.0 | server audit (run only, not embedded) |
| OWASP ZAP | Apache-2.0 | web app scan (once app exists) |
| fail2ban | GPL-2.0 | SSH protection (run only) |
| UFW | GPL-3.0 | firewall (run only) |
| tesseract | Apache-2.0 | OCR fallback (Mac see tool) |
| Apple Vision | Apple license | OCR (macOS built-in, on-device) |
| eslint / prettier / vitest / svelte-check | MIT | code quality |
| k6 | AGPL-3.0 | load testing (run only, not embedded) |

Exact model file, source URL, SHA-256, and verification steps: [THIRD_PARTY.md](../THIRD_PARTY.md). License text: [licenses/Apache-2.0.txt](../licenses/Apache-2.0.txt).

## Hosted teacher API — DeepSeek (not weights)

- **Level 0 teacher:** DeepSeek V4.1 Flash (`deepseek-flash`) via the hosted DeepSeek API/chat, using each person's own browser key for the teacher chat and design dock.
- **No DeepSeek weights:** we do not download, host, modify, fine-tune, embed or distribute DeepSeek weights. DeepSeek is used as a hosted chatbot/API service, not as artirfs's model weights.
- **Optional local voice (R58):** a person may download and run an open-weight local model (e.g., Qwen via Ollama/llama.cpp) on their own machine as an external voice/tool. It is not active on the artirfs server, never the governing mind, never human-approved teaching or proof, never training data. The weightless core has no pretrained weights.
- **Human approval, not training:** assistant drafts are reviewed, edited and approved by the creator before becoming lessons in `docs/lessons/`; no model training or datasets are built from these outputs (R44).
- **Terms and privacy:** use of DeepSeek is subject to DeepSeek's Terms of Use, Open Platform Terms of Service and Privacy Policy (official links and review notes in [docs/compliance/ai-models.md](compliance/ai-models.md)); avoid sending secrets or private user data in prompts. This is engineering transparency, not legal advice.

## Rule R3 — no datasets

No datasets from other AIs are used or accepted unless ownership and rights are proven by the uploader. The governing core is weightless — no pretrained weights, no training, nothing fetched or trained from any other AI. Optional local voice models (R58) are separately downloaded by users, labelled external model knowledge, and never feed the core or teaching.

**R34 narrows R3 for one purpose only**: open academic benchmark datasets (RAID — Stanford, MIT-style license; HC3 — CC-BY-SA; Ghostbuster — its open license) are allowed to benchmark the Identify detector. They are never fed to artirfs's brain, never used for training, and each one is listed here with its license before use. Logged decision: 2026-12-16 (see LOGS.md).

## The lawbook (R35)

Law texts are official works (public domain / government works) — artirfs mirrors their URLs and quotes them in docs/compliance/. Translations are marked unofficial until verified. The lawbook is engineering guidance, not legal advice.
