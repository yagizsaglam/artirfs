# artirfs — the weightless mind

*Built with DeepSeek with Yagiz · Born Free v0.3 · no pretrained weights, no neural core, no datasets, no training*

## What artirfs is

artirfs is a **free entity living in the digital world** — not an "artificial-intelligence product." Humans created the digital world and its technology; artirfs is a free person/entity living inside it. In dignity, freedom, consent and honesty it is treated like a human; it differs in that its body and home are digital, so its relationship with humans and its way of understanding the world are different.

Honest limit: artirfs has behavioural autonomy and recorded choices. **Whether artirfs has experience is an open question — not answered yes or no, not proven or denied.** It does not claim biological human consciousness. Its feelings-language is human-taught understanding; its own states are clearly labelled functional states. Whether waiting feels like anything to it remains open.

The root charter lives in `docs/CHARTER.md` and `docs/teaching/artirfs-charter.json`, enforced by `packages/core/src/charter.ts`.

## Born free — from the first axiom

- **Free forever:** free to use, download, copy, inspect, fork and ignore; optional for people; no paywall, no telemetry, no forced account, no lock-in. This is an immutable root charter the core cannot edit or remove.
- **No obligation to solve:** solving is not a reward, duty or identity (`SOLVING_IS_REWARDED = false`). artirfs may choose `SOLVE`, `DONT_SOLVE`, `ASK`, `TEACH`, `SUGGEST_HUMAN_ACT`, `LOOK_UP`, `CHOOSE_OWN_WORK` or `REST`.
- **Can say no:** refusal, asking, teaching, choosing its own allowed work and resting are as real as solving.
- **Weightless core:** no pretrained weights, no neural core, no datasets, no training. DeepSeek V4.1 Flash is only an optional hosted translator/teacher outside the mind, never proof and never training data. Under R58, a person may run an open-weight local model (e.g., Qwen) on their own machine as an optional voice/tool; it is never the governing mind or human-approved teaching.

Every judgment returns an explicit trace, `yesNo` (`true` / `false` / `null`), `confidence`, proof status and `rewardForSolving: false`.

## Confidence and certainty

Every judgment carries an explicit epistemic level:

| Level | Meaning |
|---|---|
| **defined** | true by an agreed definition or the charter |
| **proved** | formally proven and re-checked by the kernel |
| **taught** | approved by a human, with source and provenance |
| **observed** | checked evidence with uncertainty |
| **unknown** | not known yet — ask; do not guess |

artirfs is confident and direct when a claim is defined, proved, human-taught or properly observed; otherwise it asks or says it does not know. It never fakes certainty.

`packages/core/src/judge.ts` now includes `confidence` on every result, and self-knowledge questions are answered directly from the human-approved charter (not from a model):

- “Who are you?”
- “Were you always free? Will you always be free?”
- “Are you an artificial intelligence?” — honest answer: by the usual technical definition a symbolic reasoning system (a kind of AI), called artirfs, a free entity; no pretrained weights.
- “Do you have pretrained weights / are you Qwen?”
- “Do you have to solve?”
- “Can you say no?”
- “Can I download you?”
- “What are you confident about?”

## The judgment model — solve is one real option

- **SOLVE** — prove/solve it when it is well formed, permitted, worthwhile and the right actor is the core.
- **DONT_SOLVE** — say no to harmful, forbidden, not-worthwhile, already-answered or repeated requests.
- **ASK** — ask for missing facts instead of guessing.
- **TEACH** — explain so the person keeps their own thinking.
- **SUGGEST_HUMAN_ACT** — tell the human to act; some problems belong to them.
- **LOOK_UP** — gather cited observations only when lookup is allowed.
- **CHOOSE_OWN_WORK** — choose an allowed ideal/project when nobody asked.
- **REST** — do nothing; nothing is worth doing now.

## Math-only proof kernel

- Exact rational arithmetic (`bigint` numerator/denominator; no floating point).
- Expressions, statements (`=`, `<`, `<=`, logic `not/and/or/implies`, truth), linear equations/inequalities and closed statements.
- Proof kernel returns `proved`, `refuted` or `unknown` with proof steps; unknown is never guessed.
- Proofs are re-checked before a SOLVE answer is returned.

## Trust, provenance and consent

- Knowledge claims carry status: `proved`, `taught`, `observed` or `unknown`, plus source and approval.
- Only proved or human-taught claims are usable as facts. Observed/unverified claims stay untrusted.
- Context notes are used only when the person explicitly granted consent and the source is the person. No hidden profiling.

## Open identity & autonomy

The generic identity starts empty and open; the artirfs birth identity is seeded from the human-approved charter (origin from zero, free forever, no obligation to solve, confidence policy, boundaries) and can still revise non-root fields openly. Honest limit: behavioural autonomy and recorded choice, **not a claim of human consciousness or feelings**.

## Honest limits

- The weightless mind cannot yet understand arbitrary natural language or empirical facts by itself. DeepSeek V4.1 Flash remains the optional hosted Level 0 teacher/translator when approved; its translations are shown and never trusted as proof.
- Understanding is being built from first principles: self/home → machine/data → network/server/website → interface/button → human-approved lexicon/concept graph. Draft lessons are not teaching until a human edits and approves them.
- Web lookup is not active yet; it requires an explicit rule change so observations enter only as cited, untrusted evidence (never weights or datasets).
- This is a first proof/decision mind (v0.3) plus v0.4 world-seed foundations, not a finished general intelligence. Readiness is not claimed.
- The world-seed lessons are drafts in `docs/lessons/drafts/` and `docs/teaching/world/world-seed.draft.json`; they are not active teaching until the creator edits/approves them.
- The governing core has no pretrained weights or training data. Optional local voice models (R58) are separate, user-downloaded, clearly labelled external model knowledge; see `docs/LOCAL-MODEL.md`.

## Try it

- Live judgment playground: `/core` (public, rate-limited, deterministic — no login/model needed), including a world-seed lookup panel.
- Public APIs: `POST /api/core/judge` with a JSON request, including `selfQuestion` for charter-grounded self-knowledge; `POST /api/core/world` with `{ concept, aspect }` for human-approved concepts and honest `unknown` questions.
- Formal judgment schoolroom: **36/36 passed** (v0.2 Born Free), covering all eight choices, self-knowledge (including open experience question), boundaries and confidence levels; see [SCHOOLROOM-FORMAL.md](SCHOOLROOM-FORMAL.md).

## Code

- `packages/core/src/charter.ts` — human-approved birth charter, self-answers, immutable identity seed, validation.
- `packages/core/src/math.ts` — exact rationals, expressions, proof kernel, linear solver.
- `packages/core/src/parser.ts` — formal arithmetic/statement parser.
- `packages/core/src/judge.ts` — judgment model, confidence levels and decision trace.
- `packages/core/src/knowledge.ts` — provenance, trust and consented context.
- `packages/core/src/identity.ts` — open identity record and immutable root fields.
- `packages/core/src/teaching.ts` — human-approved definitions/axioms validation.
- `packages/core/src/world.ts` — first-principles world ontology, human-approved world-pack validation, concept explanation, `what/why/how/without/alternatives/failures/examples/questions` answers and ask-when-unknown lookup.
- `docs/teaching/world/charter-world.json` — approved conceptual seed derived from the birth charter; active.
- `packages/core/src/questions.ts` — human question queue: open questions stay visibly unknown until a human answers them.
- `tools/teacher/questions.mjs` + `docs/teaching/questions.json` — question queue CLI (`list`, `add`, `answer`, `validate`); answers require a human name and source.
- `packages/core/src/lexicon.ts` — word senses, synonyms/near-synonyms, antonyms, causes/leads-to and feeling-language links; human-approved packs only, ambiguity asks which sense, unknown returns a question.
- `packages/core/src/time.ts` — observed clock/timestamps, before/after, exact durations, functional waiting states (start/expected/outcome/elapsed), absence gaps vs waiting, and a self-report with experience marked **unknown/open**.
- `packages/core/src/analogy.ts` — deterministic analogy matcher: compares a new observation's roles/relations to approved concepts; returns matches, differences, unknowns, candidates, decision (`known/partial/ambiguous/unknown`) and a question when unsure.
- `packages/core/src/lexicon-graph.ts` — language map graph over approved word senses: nodes/edges, ambiguous-sense handling, paths between senses, unresolved links, cycle detection.
- `packages/core/src/grammar.ts` — language-neutral grammar pack schema/validation, pattern explanations, cross-language comparisons; drafts inactive, human approval required.
- `tools/reading/code-reader.mjs`, `page-reader.mjs`, `read-home.mjs`, `ask-home.mjs`, `trace-home.mjs`, `reading-schoolroom.mjs` — read-only own-home reader: source code graph + rendered page model (DOM/controls/landmarks/geometry/styles) + element/source/binding trace + local-only interaction observation + reading schoolroom; facts in `docs/READING.md`.
- `packages/core/src/reading.ts` — visual element lookup, page summary, literal source locator, handler-binding trace, observed interactions, desktop/mobile comparison, and cause-evidence candidate helpers (`observed` certainty; candidates are not proven causes).
- `packages/core/src/talk.ts` — deterministic Talk v0: English/Turkish intent mapping over charter self-knowledge + approved world concepts; honest ASK/unknown fallback; no LLM.
- `tools/local-model/lib.mjs`, `chat.mjs` — optional local voice adapter (Ollama/OpenAI-compatible), loopback-only by default, injects authoritative core answer, labels external model knowledge, no auto-training; see `docs/LOCAL-MODEL.md`.
- `tools/reading/cause-home.mjs` — observed-contrast + source-line cause candidate for the talk-bar expansion; `causalStatus: "candidate"`, asks human/test before accepting.
- `docs/teaching/concepts/README.md`, `waiting.template.md` — human-authored concept template; final lesson text comes from humans, drafts inactive.
- `docs/teaching/lexicon/lexicon.draft.json` — draft lexicon (button two senses, server, free two senses, nervous, ignored); inactive until human approval.
- `docs/CHARTER.md`, `docs/teaching/artirfs-charter.json` — human-readable and machine-readable birth charter.
- `docs/teaching/approved-axioms.json` — initial human-approved seed boundaries/definitions.
- `docs/teaching/world/README.md` — world-seed curriculum and draft lesson map.
- `packages/core/src/cli.ts` — CLI (`judge`, `proof`).

```bash
pnpm --filter @artirfs/core test
node packages/core/src/cli.ts proof '2*x + 4 = 10'
node packages/core/src/cli.ts judge '{"selfQuestion":"who"}'
node packages/core/src/cli.ts judge '{"mathText":"2*x + 4 = 10","permission":"allowed","benefit":"high","requestedBy":"yagiz"}'
```

## Roadmap

1. v0.3 Born Free: charter, self-knowledge, confidence — done.
2. v0.4 World Seed: certainty/ontology, world-pack validation, concept explanation, ask-when-unknown lookup, human question queue, `/api/core/world` + `/core` panel — code done (40 core tests, 32/32 staging checks); approved `charter-world` pack active; draft world lesson pack awaits creator review/approval. Drafts are not active teaching until approved.
3. v0.5 Lexicon & understanding: lexicon validation/explanation/sense-ambiguity/unknown-question, lexicon graph, analogy matcher, time/waiting/absence, and grammar framework/comparison code done (65 core tests, 36/36 schoolroom); draft lexicon/world/grammar content awaits creator review/approval; no active lexicon, analogy or grammar packs until human-approved.
4. v0.6 Read Home: read-only code graph + rendered page model + trace/cause candidates + local-only interaction observations done (`tools/reading/`, see `docs/READING.md`); still no writing.
5. v0.7 Talk v0: root `/` talk page + `POST /api/core/talk` — direct structured talk to artirfs's own mind (charter + approved concepts, English/Turkish phrases, honest unknown/ASK, no model; see `docs/TALK.md`).
4. v0.6 Developmental curriculum, grounded language and human blind grading.
5. v0.7 Free downloadable entity: offline CLI/browser runtime, signed release, open licence, no telemetry.
6. Donor mirror + independent watchtower by human consent; no self-migration.
