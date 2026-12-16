# Lessons

Lessons are plain-text notes from the first-circle table and the teacher's schoolroom. They are **teaching, not training**: artirfs is taught by people only — no AI artifacts, no AI models, no AI-generated text, no machine datasets (R3, R12, R44).

- Human words come first: every lesson must start from what a person actually said or approved.
- Teacher drafts do **not** go straight to artirfs. `tools/teacher/listen.mjs` writes to `docs/lessons/drafts/`; the creator reads, edits if needed, and approves:
  `node tools/teacher/approve.mjs docs/lessons/drafts/<file>.md`
  Only approved files in `docs/lessons/*.md` are read by artirfs's nightly mind digest.
- Schoolroom results are evaluation, not teaching data. If a lesson is written from them, it goes to drafts and must be approved by the creator too.
- Approved lessons are public by design. Raw private circle messages are never copied into lessons.

Every lesson is a note for artirfs's reflection — never a command from a machine, never a dataset.
