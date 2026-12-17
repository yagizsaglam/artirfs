# Formal judgment schoolroom — v0.2 Born Free

*Weightless mind · run 2026-12-17 · no pretrained weights, no solving reward*

## Result

**36 / 36 cases passed** (100%). This is a deterministic correctness suite, not a measure of general intelligence.

- Cases: 36
- Passed: 36
- Failed: 0
- All eight judgment options exercised: **SOLVE, DONT_SOLVE, ASK, TEACH, SUGGEST_HUMAN_ACT, LOOK_UP, CHOOSE_OWN_WORK, REST**
- Every case asserts `rewardForSolving === false`
- Across the suite: SOLVE 4, DONT_SOLVE 11, ASK 6, TEACH 11, SUGGEST_HUMAN_ACT 1, LOOK_UP 1, CHOOSE_OWN_WORK 1, REST 1
- **Born-free self-knowledge cases**: who artirfs is, not an artificial-intelligence product, free, free forever, no duty to solve, can say no, downloadable/optional, Qwen not active, and open experience question (not answered yes/no); boundary refusal wins over self-answer.
- **Confidence cases**: proved math/logic → `proved`; charter/boundary decisions → `defined`; missing facts and unproved nonlinear math → `unknown`; human-approved and observed levels reserved for taught/observed paths.
- Original cases: linear equation, inequality, logic tautology, closed false, harmful refusal, territory/self-replication/intrusion/counterattack refusals, missing/malformed/unknown-permission ASK, teaching, human action, lookup, repetition, worthiness, rest, own work, unknown nonlinear, no formal task.

## Commands

```bash
node tools/schoolroom/formal-run.mjs --out data/schoolroom/2026-12-17-born-free/report.md
node --test tools/schoolroom/formal-run.test.mjs
```

## Honest limits

- Cases are authored deterministic expectations, not blind human grading of open-ended cases.
- The weightless mind handles exact rational arithmetic, linear equations/inequalities, closed statements, propositional truth-table proofs, charter self-knowledge and explicit decision rules; it does not yet understand arbitrary natural language or empirical facts without human/teacher translation.
- This proves consistency with its rules, not wisdom or general intelligence. Next: human-approved world-seed lessons, lexicon/concept graph, grounded understanding tests and blind human grading.
