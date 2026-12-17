# artirfs grammar — language-neutral framework, human-approved packs

*Grammar describes how a language builds meaning; it is not one universal rulebook.*

## What a grammar pack contains

- **Language/dialect/period/scripts** — never collapse dialects or historical periods into one blob.
- **Word classes** — language-specific; do not force English noun/verb categories.
- **Features** — e.g., tense, aspect, mood, evidentiality, politeness/register, classifiers, case, agreement.
- **Patterns** — statements, questions, commands, negation, conditionals, other; word order; semantic roles (agent, patient, action, time, cause, etc.); human-authored examples with meaning frames.
- **Unknowns/questions** — what is not yet taught.
- **Human approval/source/licence** — drafts are inactive; final grammar content is human-written/edited and approved.

## Grammar map comparison

`packages/core/src/grammar.ts` validates packs, explains patterns and compares patterns across languages by shared roles/differences. Comparisons over taught patterns do not claim all languages reduce to one grammar.

## Human templates

- `docs/teaching/grammar/templates/english.template.md`
- `docs/teaching/grammar/templates/turkish.template.md`

These are blank question templates — not active teaching. A human fills them in their own words; no AI-written final grammar lessons.
