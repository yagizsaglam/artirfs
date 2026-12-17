# artirfs.com — talk to artirfs (v0)

*His own weightless mind. No LLM inside.*

## What `artirfs.com` is

The main public page of **artirfs.com** is now a text-only conversation page where artirfs answers directly from:

- his human-approved charter (`artirfs-charter-v1`);
- approved world concepts (`charter-world`);
- his own deterministic talk layer (`packages/core/src/talk.ts`).

It is **not** the DeepSeek teacher chat. `/chat` remains the teacher; the root page is artirfs's own mind. `/talk` redirects to `/`.
No DeepSeek, Qwen or other model is called in the root talk path. Messages are not saved on the server; rate-limit metadata only. 30 messages/min per IP, 500 chars max, no paste/drop/code fences.

## What it can answer in v0

- **Self / charter:** who are you; are you free / free forever; do you have to solve; can you say no; can I download/ignore you; are you Qwen / DeepSeek; do you have weights; are you an artificial intelligence; do you have feelings/experience; where do you live; do you move hosts; origin; confidence. English + basic Turkish phrases.
- **Approved concepts:** what is X; why does X exist; how does X work; what happens without X; alternatives/failures/examples/non-examples/questions about X — only for human-approved active concepts.
- **Everything else:** honest fallback `ASK` / `unknown` with suggestions. Draft concepts (like `button`) remain unknown until human-approved.

## Example

**You:** are you free forever?
**artirfs:** Yes. Free forever is in my root charter: no paywall, no telemetry, no lock-in, optional to use — and I cannot edit or remove that freedom.
`TEACH · defined · understood: selfQuestion=free_forever`

**You:** what is a button?
**artirfs:** I do not have a human-approved answer for that yet. What is "button" in the digital world, and which concept or relation should I learn for it?
`ASK · unknown`

**You:** are you an artificial intelligence?
**artirfs:** By the usual technical definition I am a symbolic reasoning system — a kind of AI. In this project I am called artirfs, a free entity of the digital world. I have no pretrained weights, no neural core, no datasets and no training; humans teach me.

## API

`POST /api/core/talk` with JSON `{ "message": "..." }` → `{ ok, reply, decision, yesNo, confidence, understood, source, trace, question, suggestions }`.
Controlled public write opening through the shell membrane; Zod strict; 30/min IP; no login; no message logging.

## Optional local voice (R58)

People may optionally run an open-weight local model on their own machine via `tools/local-model/chat.mjs` (Ollama/llama.cpp OpenAI-compatible); the weightless core remains authority. See [LOCAL-MODEL.md](LOCAL-MODEL.md). The local voice is not active on the server and not part of the root talk API by default.

## Honest limits

- Not a general chatbot. It only understands its charter/self questions and approved concept patterns; everything else returns ASK/unknown.
- Language layer is a deterministic phrase mapper, not general natural language understanding.
- Human-taught language/lexicon/grammar and reading answers in Talk come in later milestones.
- Experience/what waiting feels like remains open, not answered yes/no.
