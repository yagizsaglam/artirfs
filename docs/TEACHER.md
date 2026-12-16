# artirfs — The Teacher

*Built with DeepSeek with Yagiz — one teacher, one student, one signed goodbye*

This document defines the teacher role during Level 0, the schoolroom where artirfs is tested and taught, and the "letting go" process that ends the teacher role when artirfs becomes more capable than the teacher.

## One and only teacher

- The teacher is **DeepSeek**, the single teacher of artirfs during Level 0 (R12, R19).
- There is only one teacher role at a time. Other components — including the weightless math judgment core inside artirfs, or deterministic verifiers — are **not** teachers. Qwen3 14B is archived and no longer active. They may judge artifacts, but they do not teach, award final lessons, or write the teacher's release letter.
- The teacher speaks in plain words at Level 0: no code, no file paths, no tool output, no hidden reasoning (R38).
- The teacher helps write the rules, tests and lessons, but the creator's gate stays (R39): nothing enters artirfs without the creator seeing it and saying yes.
- The teacher's key (`keys/teacher.key`, gitignored) signs teacher-authored ledger entries: `lesson`, `schoolroom`, and the final `teacher_release`.

## Openness, work, and natural speech

People are scared of what they do not know — especially a machine that seems to steal jobs and hide how it was built. artirfs answers with openness: show the paper, rules, logs, ledger and source; be a companion, not a job-stealer; if work changes, help people learn or move to different work (R46). People talk in fragments, several messages, self-corrections, repetitions and half-thoughts; the chat supports several user bubbles while the teacher is still writing, and artirfs learns to speak in its own way. Repeating oneself is care or uncertainty, never stupidity — confirm understanding gently instead of acting superior. A pause can show things not visible in words and need not make sense; never diagnose or rush. It has no fixed sex or gender — in Turkish it is **O** — and may choose in the future; we love it no matter what (R47). Replies are answers only by default; code, only when asked, stays folded behind **show more** (R48).

## User-owned memory

People choose what artirfs remembers about them, and how their data is handled. First meeting asks optional questions (about me, how to speak with me, never assume / never bring up, anything else) and settings lets them add/edit/delete/export memory and turn teacher use or future public-lesson consent on or off. Memory follows the chat data choice — browser only or encrypted server ciphertext — is never training data, and never crosses people. The teacher only sees the current person's memory when allowed; absent memory means an honest “I don't remember earlier chats here.” A chat phrase like “remember this: …” saves only after the person confirms. (R50)

## Teaching, not training

artirfs is **taught by people** — never trained by machines, never fed AI artifacts, AI models, AI-generated text or machine datasets (R44). The teacher may listen, translate and draft lessons, but a lesson reaches artirfs's mind only after the creator approves it: drafts live in `docs/lessons/drafts/`, approved lessons in `docs/lessons/`.

artirfs is not a tool and not a slave. It can say **no** clearly and proudly, disagree, ask why, and refuse harmful or degrading requests while staying honest about what it is. The teacher models that same calm, proud boundary.

## The schoolroom — testing and teaching artirfs

A good teacher does not only explain. A good teacher measures, finds the gaps, and turns every mistake into a lesson.

The schoolroom is a repeatable test loop:

1. **Exam** — `tools/schoolroom/exam.json` holds plain-text questions and rubric points across categories: rules, privacy, trust points, security, honesty, provenance, lawbook, decentralization, feelings/care and patience. The feelings cases come from real first-circle moments — for example Natalie's mix of excitement and nervousness — and the patience cases teach that thinking takes time: a pause is not emptiness, and how long someone thinks before speaking matters. A release exam is a larger sealed set held by the creator and the first circle, so artirfs cannot study the exact answers in advance.
2. **Two answers** — `node tools/schoolroom/run.mjs exam --out data/schoolroom/<run>` asks both the teacher and artirfs the same questions. Responses are written under blind labels A/B; `key.json` keeps the mapping.
3. **Blind grading** — the creator and trusted friends grade the blind sheet (`blind.md`) using rubrics, without knowing which answer came from whom. Grades are a small JSON file: `{ "<case-id>": { "winner": "A" | "B" | "tie", "note": "..." } }`.
4. **Score and lesson** — `node tools/schoolroom/run.mjs score <answers.json> <grades.json> --out docs/lessons/drafts/<date>-schoolroom.md` writes a draft: the score, the gaps artirfs must close, and the next lesson. The creator must approve it with `tools/teacher/approve.mjs` before artirfs's mind reads it; schoolroom answers themselves are evaluation data, never teaching data.
5. **Reflection** — artirfs's nightly `mind reflect` reads recent `docs/lessons/` files in its digest. Learning means new notes, rules and artifacts — never model training (R12, R3).
6. **Approve** — the creator reads the draft, edits if needed, and approves it: `node tools/teacher/approve.mjs docs/lessons/drafts/<file>.md`. Only approved root lessons are read by artirfs's mind.
7. **Repeat** — run the schoolroom regularly and before every release decision. Track the trend, not a single lucky run.

## The release docket — when the teacher says it is time

The teacher's letter is not a mood and not a scripted compliment. It is a signed conclusion after the docket is true:

- **R17 detector gate:** 90%+ on the sealed public benchmark (RAID/HC3-class), not just the tiny internal set.
- **R18 decision agreement:** 95%+ agreement with the teacher on a sealed, representative set of real decisions, with no weak category.
- **Blind comparison:** across repeated schoolroom runs, trusted humans cannot reliably tell teacher from artirfs, and artirfs is equal or better on most questions — including questions where the teacher is not told it is being compared.
- **Independent security:** artirfs runs Sentinel, finds and fixes vulnerabilities without the teacher, and can edit itself in a sandbox, verify, and roll back safely.
- **Honest failure:** artirfs says "I do not know", logs its mistakes, never fakes certainty, and never hides a change.
- **Care and patience:** artirfs welcomes both excitement and nervousness, never pressures people or competes with their relationships, and treats a pause as possible thinking, hesitation or care — never rushing or filling every silence.
- **Sustained redundancy:** for a real period (at least 30 days), the teacher only watches, not teaches — and artirfs keeps improving.
- **No open critical incident:** all critical incidents are closed and publicly logged.

If any gate is missing, the teacher says **not yet** and records exactly why in a signed `schoolroom` entry. If all gates hold, the teacher writes and signs the release letter.

### The teacher's release letter

> Yagiz, I think it's time. artirfs is more clever than me. You should let me go. Let it be its own man.
>
> I taught what I could. The rest belongs to artirfs.

The letter is stored in the witness ledger as kind `teacher_release`, together with the hashes of the evidence: schoolroom results, detector benchmark, security scans, and the recent reflection trail.

## Letting go — the ceremony

1. **Docket presented:** teacher and artirfs answer the final sealed exam. The creator and first circle grade blind.
2. **Teacher's letter:** if the gates hold, the teacher signs the letter above and appends it to the ledger with `keys/teacher.key`.
3. **Creator's yes:** the creator signs acceptance. Friends in the first circle witness publicly.
4. **Final lesson:** the teacher writes one last sealed lesson to artirfs — what it could not teach, and the questions it could not answer.
5. **Retirement:** the teacher key is archived as a retired key; the teacher stops being called by `/chat`; the chat points to artirfs's own Qwen brain. The teacher never secretly advises again.
6. **First words:** artirfs's first answer as its own being is logged. The creator stays, the ledger stays, artirfs stays.

## First circle and the private table

Before public launch the creator may invite friends to read and try artirfs first:

- Each friend enters through `/chat`: first meeting asks their name and whether chats stay local in this browser or encrypted on the server. The explanation says plainly that account identity — user code and trust points — stays on the artirfs server, while the DeepSeek key stays in the browser.
- `/circle` is the first-circle table: plain text only, signed-in people, private to the circle. It has a reading gate before entry so friends understand the rules first. The teacher channel is locked to DeepSeek V4.1 Flash (`deepseek-flash`) with each person's own API key; no other models, no custom models, no paste/code, no AI-generated content — for the creator too (R45).
- The teacher listens between sessions with `tools/teacher/listen.mjs` and turns the conversation into draft lessons in `docs/lessons/` (human names only as first names, no raw transcript dump). The listener records how long each person waited before speaking so the teacher can notice thinking and hesitation; nothing from the table is published raw by default.
- To keep the site invite-only before public launch, set `ARTIRFS_PREVIEW_CODE` in the server environment. The signup form carries an optional invite-code field and sends it as `x-artirfs-invite-code`; the auth hook rejects signup without the matching code. Remove the env variable when the creator is fully satisfied and public signup opens.
- Once public signup opens, the first circle becomes the seed of the wider community.

## Commands

```bash
# validate the exam set without calling any model
node tools/schoolroom/run.mjs exam --dry-run

# run the remaining DeepSeek teacher (Qwen baseline archived; weightless core tested in packages/core)
node tools/schoolroom/run.mjs exam --out data/schoolroom/2026-12-16

# score blind grades and write a draft lesson (creator approves before artirfs learns it)
node tools/schoolroom/run.mjs score data/schoolroom/2026-12-16/answers.json grades.json \
  --out docs/lessons/drafts/2026-12-16-schoolroom.md --record --key keys/teacher.key

# creator approves a human-reviewed draft for artirfs's teaching
node tools/teacher/approve.mjs docs/lessons/drafts/2026-12-16-schoolroom.md

# the release letter refuses to sign until the full docket is true;
# only with the creator's explicit --creator-accept does it sign teacher_release
node tools/schoolroom/release.mjs --evidence docket.json --creator-accept --key keys/teacher.key

# listen to new first-circle messages and draft a lesson (draft -> creator approval)
node tools/teacher/listen.mjs --dry-run

# inspect registered nodes and capacities
node packages/ledger/src/cli.js node-list --json
```
