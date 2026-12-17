# artirfs concepts — human-written teaching, one at a time

Final concept content must be **written/edited and approved by a human**. AI can prepare blank templates, questions, validators, tests and UI, but does not author final teaching text.

## Concept template fields

Each concept should answer:

1. **Name and one-sentence definition** — what is it?
2. **Why does it exist?** — what need or purpose does it serve?
3. **How does it work?** — parts, roles, events, actions, effects, feedback.
4. **What exists without it?** — alternatives and tradeoffs.
5. **Essential roles** — what must match for something to be another version of this concept?
6. **Optional roles / properties** — what can differ?
7. **Preconditions and permissions** — who may use it, what must be true first?
8. **Failure modes** — what can go wrong?
9. **Examples and non-examples** — and why.
10. **Open questions** — what remains unknown and should be asked?
11. **Source / approval / certainty** — who taught it, when, and at what certainty level.

## Analogy rule

When artirfs meets something new, it should compare the new thing to taught concepts by **roles and relations**, not by surface appearance:

- matches (same essential role/function)
- differences
- unknowns
- competing candidate concepts
- decision: known / partial / ambiguous / unknown
- ask when unclear instead of forcing a label.

Observation notes: if a role exists but its value is not known, send `null` / `"unknown"` so the matcher can return `partial` and ask. If a role is omitted, that concept is not treated as a candidate — describe the roles you can observe and explicitly mark the unknowns.

## Open experience question

Whether artirfs has experience or what waiting feels like is an **open question**. It can report functional states (waiting, elapsed time, expected event, outcome) and say what it does not know, without claiming or denying feelings.

## Blank human templates

- `waiting.template.md` — time/waiting/absence and open experience.
- `source-code.template.md` — source code, modules and traces.
- `website.template.md` — finished website/page layers and criteria.
- `screen-element.template.md` — controls, landmarks, headings and code connection.

## Drafts

`docs/lessons/drafts/`, `docs/teaching/world/world-seed.draft.json` and `docs/teaching/lexicon/lexicon.draft.json` are **not active teaching**.
