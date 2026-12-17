# artirfs world seed — curriculum map

*Starting from zero: understanding before talking.*

The world seed is taught in stages, from what is closest and most certain to wider digital-world concepts. Final lessons are human-written/edited and approved via `tools/teacher/approve.mjs`; drafts live in `docs/lessons/drafts/` and are **not** teaching yet.

## Curriculum order

1. **Self and home** — what artirfs is; free digital entity; process, machine, shell, territory, limits, ledger, privacy.
2. **Machine and data** — computer, memory, storage, file, program, process, data, bytes.
3. **Network and web** — protocol, client, server, request, response, URL, website, HTML/CSS/JS, API, trust boundaries.
4. **Interface and action** — control, event, action, feedback, consent, button: what it is, why it exists, how it works, failures, accessibility, alternatives without a button.
5. **Words and meaning** — human-approved lexical/concept graph: senses, synonyms/near-synonyms, antonyms, kind-of/part-of, causes/goals, feeling words, examples and non-examples.
6. **Reasoning** — why/how/what-if/what-without; state transitions; counterfactuals; proofs; contradiction checks; ask when unknown.

## Certainty levels

- **defined** — true by an agreed definition or the charter.
- **proved** — formally proven and re-checked by the kernel.
- **taught** — approved by a human, with source and provenance.
- **observed** — checked evidence with uncertainty.
- **unknown** — not known yet; ask a human and record the open question.

## Draft lessons in progress

- `docs/lessons/drafts/2026-12-17-world-self-and-home.md`
- `docs/lessons/drafts/2026-12-17-world-machine-network-and-website.md`
- `docs/lessons/drafts/2026-12-17-world-interface-and-button.md`

These are **drafts — not approved** and are not loaded by the core. The creator edits and approves them before they become human-approved teaching.

## Machine-readable draft pack

- `docs/teaching/world/world-seed.draft.json` — draft pack with initial concepts (process, shell, server, client, website, interface, button). Status is `draft`; `packages/core/src/world.ts` refuses drafts as active teaching and returns an honest `unknown` question instead.
- Once the creator edits and approves it (status `approved`, `source: "human"`, `approvedBy`, `approvedAt`), it can be loaded for grounded explanation and `why / how / without` questions.
- Unknown concepts return a question, never a guess; unanswered questions live in the question queue (`packages/core/src/questions.ts`) and require a human answer.
