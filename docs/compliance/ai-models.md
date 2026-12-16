# artirfs — AI models & hosted chatbot use

*Engineering/compliance transparency note · checked 2026-12-16 · not legal advice*

artirfs is built with **Yagiz + DeepSeek** at Level 0. We do not train on machine data, download or embed other models, or use other AI models for teaching. This page records exactly which models are used, how, and what is still open for legal review.

## Which models are used

| Role | Model | How it is used | Weights? | License / terms |
|---|---|---|---|---|
| artirfs's own mind and gate check | **Weightless math judgment core** | Deterministic proof kernel + explicit judgement rules starting from minimal logic/arithmetic axioms; no pretrained weights or neural core | **No weights at all** | Original MIT project code; see [CORE.md](../CORE.md) |
| Level 0 teacher | **DeepSeek V4.1 Flash (`deepseek-flash`)** | Hosted chat/API assistant for the teacher chat, ideation, code drafting, and design drafts | **No** — we do not download, host, modify, fine-tune, embed or distribute DeepSeek weights | DeepSeek Terms of Use, Open Platform Terms of Service, Privacy Policy |
| Archived Qwen3 14B | none (removed) | Previously the Level 0 brain; stopped and removed from active use on 2026-12-16; history stays in the ledger | Not active | Apache-2.0 archive record in [THIRD_PARTY.md](../../THIRD_PARTY.md) |
| Any other AI model | none | Not used for teaching, drafting or building artirfs | — | — |

**Chair/creator's own API key:** each person uses their own DeepSeek API key; for the teacher chat it stays in their browser and is sent only to DeepSeek. artirfs does not proxy or store that key. The design dock's describe-by-words also uses the browser key. This is a deliberate Level 0 design choice (R45) that we must keep reviewing against DeepSeek's terms (including their warning about keys in client-side code).

Official DeepSeek documents (links checked 2026-12-16):

- Terms of Use: https://cdn.deepseek.com/policies/en-US/deepseek-terms-of-use.html
- Open Platform Terms of Service: https://cdn.deepseek.com/policies/en-US/deepseek-open-platform-terms-of-service.html
- Privacy Policy: https://cdn.deepseek.com/policies/en-US/deepseek-privacy-policy.html

These are third-party documents that can change; re-check them before making compliance claims, and consult a qualified lawyer for jurisdiction-specific advice.

## Why this is not model training or weight use

- We do **not** extract, copy, fine-tune, merge, or redistribute DeepSeek weights.
- artirfs has no pretrained weights or neural core: the active mind is a math-only judgment core. The old Qwen3 14B model is archived/removed from active use and is not trained on anything.
- DeepSeek is used like a hosted chatbot/assistant: it generates draft replies, code suggestions, and design/lesson drafts under its own service terms. Its outputs are not automatically teaching data.
- **R44 human gate:** assistant drafts live in `docs/lessons/drafts/`; a lesson enters `docs/lessons/` only after the creator reviews, edits and approves it with `tools/teacher/approve.mjs`.
- Approved lessons are public teaching notes read by artirfs's mind digest/reflection. Learning means reflection notes and artifacts — never weight training (R12, R44).
- No Claude, OpenAI, Gemini or other AI model is used for artirfs's teaching or drafting.

**Important limit:** "not using weights" is not a universal legal immunity. Hosted API use still involves DeepSeek's terms, privacy policy, output/copyright questions, attribution/trademark rules, and local law. This page is honest engineering guidance, not a legal opinion.

## Privacy and data rules for prompts

- Do not send secrets, passwords, API keys, private user data, or other people's personal data to the teacher or design assistant.
- DeepSeek processes submitted prompts under its own privacy policy; where an opt-out from service improvement/model training is available, each account holder should choose it according to their own preference.
- artirfs chat data controls (local browser or encrypted server storage), user-owned memory, and first-circle privacy rules are separate from DeepSeek's processing. Only public, consented material enters public lessons/worklogs.
- Worklogs and lessons must contain no raw private transcripts, no keys, and no personal data beyond what the person explicitly approved for public teaching.

## Copyright, attribution and trademark checklist

1. Human review: every AI-assisted code/doc/design change is reviewed and accepted by Yagiz before shipping or becoming a lesson.
2. Preserve license notices and third-party attributions (MIT for artirfs code, Apache-2.0 for Qwen3, etc.).
3. Do not paste third-party code without checking its license; do not claim exclusive authorship over AI outputs.
4. "Built with DeepSeek with Yagiz" is factual attribution. artirfs is not affiliated with, sponsored by, or endorsed by DeepSeek; do not use DeepSeek marks as artirfs branding.
5. Record significant decisions and provenance in public `docs/LOGS.md`, worklogs, and the witness ledger.
6. Re-check the official DeepSeek terms and privacy policy before relying on any output-rights or data-processing claim.

## Related documents

- [TEACHER.md](../TEACHER.md) — teaching, human approval gate, schoolroom
- [TRANSPARENCY.md](../TRANSPARENCY.md) — license audit
- [THIRD_PARTY.md](../../THIRD_PARTY.md) — model files, hashes and hosted-API note
- [LOGS.md](../LOGS.md) — public decision history
