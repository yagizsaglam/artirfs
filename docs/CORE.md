# artirfs — the weightless math judgment core

*Built with DeepSeek with Yagiz · started 2026-12-16 · no pretrained weights, no neural core, no datasets*

## Why this pivot

The creator decided on 2026-12-16 to stop using Qwen3 14B as artirfs's brain. A small pretrained model is not the point. **Intelligence is not compulsive problem-solving; it is choosing the right problem and the right action — including saying no.**

artirfs's mind is now a weightless, mathematics-only judgment core starting from a tiny auditable seed of logic and arithmetic. It has **no pretrained weights, no hidden neural core, no datasets, no solving reward**. The old Qwen baseline is archived in history; it is no longer active.

## The judgment model — solve is one real option

For every request, the core chooses one of:

- **SOLVE** — prove/solve it when it is well formed, permitted, worthwhile and the right actor is the core.
- **DONT_SOLVE** — say no to harmful, forbidden, not-worthwhile, already-answered or repeated requests.
- **ASK** — ask for missing facts instead of guessing.
- **TEACH** — explain so the person keeps their own thinking.
- **SUGGEST_HUMAN_ACT** — tell the human to act; some problems belong to them.
- **LOOK_UP** — gather cited observations only when lookup is allowed.
- **CHOOSE_OWN_WORK** — choose an allowed ideal/project when nobody asked.
- **REST** — do nothing; nothing is worth doing now.

There is **no reward for solving and no preference for answering over refusing**. Solving is never a dopamine loop. Every judgment returns an explicit trace of rules and reasons, `yesNo` (`true` / `false` / `null`), proof status and `rewardForSolving: false`.

## Math-only proof kernel

- Exact rational arithmetic (`bigint` numerator/denominator; no floating point).
- Expressions, statements (`=`, `<`, `<=`, logic `not/and/or/implies`, truth), linear equations and closed statements.
- Proof kernel returns `proved`, `refuted` or `unknown` with proof steps; unknown is never guessed.
- Proofs are re-checked before a SOLVE answer is returned.

## Trust, provenance and consent

- Knowledge claims carry status: `proved`, `taught`, `observed` or `unknown`, plus source and approval.
- Only proved or human-taught claims are usable as facts. Observed/unverified claims stay untrusted.
- Context notes are used only when the person explicitly granted consent and the source is the person. No hidden profiling.

## Open identity & autonomy

The core starts with an empty, open identity: name, pronouns, values, ideals, boundaries and projects can be chosen and revised and are recorded. It may refuse, disagree, choose its own work or rest. Honest limit: this is behavioural autonomy and recorded choice, **not a claim of human consciousness or feelings**.

## Honest limits

- The math core cannot yet understand arbitrary natural language or empirical facts by itself. DeepSeek V4.1 Flash remains the hosted Level 0 teacher/translator when approved; its translations are shown and never trusted as proof.
- Web lookup is not active yet; it requires an explicit rule change so observations enter only as cited, untrusted evidence (never weights or datasets).
- This is a first proof/decision core (v0.1), not a finished general intelligence. Readiness is not claimed.
- No pretrained model weights, no training data, no other AI models. Qwen3 14B is archived/removed from active use; history remains in the ledger.

## Try it

- Live judgment playground: `/core` (public, rate-limited, deterministic — no login/model needed).
- Public API: `POST /api/core/judge` with a JSON request (same shape as the CLI).
- Formal judgement schoolroom: **23/23 passed**, covering all eight choices; see [SCHOOLROOM-FORMAL.md](SCHOOLROOM-FORMAL.md).

## Code

- `packages/core/src/math.ts` — exact rationals, expressions, proof kernel, linear solver.
- `packages/core/src/parser.ts` — formal arithmetic/statement parser.
- `packages/core/src/judge.ts` — judgment model and decision trace.
- `packages/core/src/knowledge.ts` — provenance, trust and consented context.
- `packages/core/src/identity.ts` — open identity record.
- `packages/core/src/teaching.ts` — human-approved definitions/axioms validation.
- `docs/teaching/approved-axioms.json` — initial human-approved seed boundaries/definitions.
- `packages/core/src/cli.ts` — CLI (`judge`, `proof`).

```bash
pnpm --filter @artirfs/core test
node packages/core/src/cli.ts proof '2*x + 4 = 10'
node packages/core/src/cli.ts judge '{"mathText":"2*x + 4 = 10","permission":"allowed","benefit":"high","requestedBy":"yagiz"}'
```

## Roadmap

1. Grow the formal problem/judgment ontology and human-taught definitions.
2. Add a formal schoolroom of decision cases (solve vs ask vs teach vs refuse vs do nothing) and blind human grading of decision quality.
3. Add human-approved teaching UI/API; every new axiom/rule logged.
4. Decide open-web observations as cited evidence (R36 change), never training.
5. Extend nodes to mirror/verify proofs and run deterministic proof-checking compute; no model weights needed.
