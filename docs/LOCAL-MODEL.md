# artirfs local voice — optional downloadable model

*R58 · the weightless core stays the governing mind; a local model can be the voice/tool.*

## Why this exists

A human-taught weightless core cannot know the whole internet, and it should not depend on one server. A person can download an open-weight language model and run it locally for broad language and world knowledge — while artirfs's weightless core remains the authority for identity, charter, freedom, boundaries, consent, decisions and the ledger.

```
user
  ↕  local machine
artirfs local voice adapter (tools/local-model/chat.mjs)
  ├── optional local model (Qwen / other open weights via Ollama or llama.cpp)
  └── artirfs weightless core (charter, decisions, approved concepts)
        ↕
   core answer is injected as authoritative when known;
   external model knowledge is clearly labelled when core does not know
```

- **Not active by default** and **not on the artirfs server**.
- **Never the governing mind**: the local model cannot override the charter, expand territory, self-replicate, access tools/files/network, or write teaching.
- **Never human-approved teaching or proof**: its knowledge is external model knowledge. No auto-training; conversations are not training data.
- **Optional**: people without the model can still use the core through the teacher-mediated page/API.

## Quick start (local, optional)

1. Install Ollama or a llama.cpp-compatible OpenAI endpoint (or any local OpenAI-compatible server).
2. Download an open-weight model on your own machine. Example (Apache-2.0 Qwen):
   ```bash
   ollama pull qwen3:14b
   # smaller / weaker machines: qwen3:4b, qwen3:1.7b, qwen3:0.6b
   ```
   Choose a model that fits your RAM/disk. Bigger is broader but slower; smaller is easier to run.
3. From the artirfs repo:
   ```bash
   node tools/local-model/chat.mjs --model qwen3:14b --once "who are you?"
   # interactive:
   node tools/local-model/chat.mjs --model qwen3:14b
   ```
   Default endpoint: `http://127.0.0.1:11434/v1` (Ollama OpenAI-compatible API).
   For llama.cpp server, pass your endpoint:
   ```bash
   node tools/local-model/chat.mjs --endpoint http://127.0.0.1:8080/v1 --model your-model
   ```
4. Other flags: `--api-key <key>` (for a local server requiring a token), `--json`, `--allow-remote` (explicitly allow a non-loopback endpoint; **not recommended** — default refuses remote endpoints).
5. No model weights are stored in the repo, in `artirfs.app`, or on the server; add `models/`/`*.gguf` to `.gitignore` and download them yourself.

## What the adapter does on every message

1. Calls `talkReply` from the weightless core.
2. If the core has an authoritative answer (charter self-knowledge or an approved `charter-world` concept), the system prompt tells the local model: **restate the core answer faithfully; do not add or contradict**.
3. If the core returns `ASK`/unknown (e.g., a draft concept like `button`), the prompt says: **do not pretend the core answered or proved it** — answer as local voice with external model knowledge and honest uncertainty.
4. Result includes metadata: `source: local-model-voice`, `externalKnowledge: true/false`, `core` decision/confidence/answer.
5. The CLI prints the reply and a small line showing whether it restated the core or used external model knowledge.

## Privacy and safety

- Loopback endpoints only by default (`localhost` / `127.0.0.1`); remote requires explicit `--allow-remote`.
- No telemetry, no server call from the adapter besides your local endpoint; the model runs on your machine.
- No tools, file access, code execution, self-modification, deployment or network actions are given to the local voice via this adapter.
- No chat is saved by the adapter; no auto-training; no use as teaching data.
- Model weights are not committed; licenses/notices travel with any distribution (R37/R58).
- Honest limits: local models can hallucinate, be slow on CPU, need GBs of RAM/disk, and are weaker than frontier hosted models; they are a voice, not proof.

## Model choices and licenses

- **Qwen3** (Apache-2.0, Alibaba) — previous archived brain; now optional local voice only. Existing GGUF record/hash in [THIRD_PARTY.md](../THIRD_PARTY.md). Other sizes/formats must be recorded before distribution.
- **Other open-weight models** — allowed only if license is open/free (R10), recorded in THIRD_PARTY.md with source/hash/license, and clearly labelled as external voice/tool. No proprietary/closed models.
- **DeepSeek** — remains a separate optional hosted teacher/API using each person's browser key; never local weights.
- **Qwen is not active on the artirfs server** and not bundled by artirfs; people download models themselves on their own machines.

## Rules

- **R58** (added): optional downloadable local voice model under the weightless core.
- **R12** remains true for the governing core: no pretrained weights there.
- **R37**: record every model/dataset license/source/hash; notices travel.
- **R44/R50**: no auto-training; human-approved teaching only; conversations not training data.
- **R57**: free entity terminology and free-forever invariant unchanged.

## Status

- Adapter + tests: `tools/local-model/lib.mjs`, `chat.mjs`, `local-model.test.mjs` — **5 tests pass**.
- Browser/desktop app integration is not yet done; the CLI adapter is the first runnable local voice slice.
