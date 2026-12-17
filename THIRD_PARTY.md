# artirfs — Third-party models & weights

*Built with DeepSeek with Yagiz*

**R37:** every model or dataset we run is recorded here with its license, source, exact file hash, and any changes. The full license text ships in `licenses/`. Nothing runs without a recorded license.

> **2026-12-16 archive notice / 2026-12-17 R58 update:** Qwen3 14B is no longer artirfs's governing brain or gate. artirfs moved to a weightless mathematics-only judgment core ([docs/CORE.md](docs/CORE.md)) with no pretrained weights or neural core. Under R58, a person may download and run an open-weight local model (e.g., Qwen via Ollama/llama.cpp) on their own machine as an optional voice/tool; it is never the governing mind, never human-approved teaching or proof, and not active on the artirfs server. The Qwen entry below is kept as public history/license record and is not bundled or distributed by artirfs.

## Qwen3 14B — archived brain (removed from active use)

| | |
|---|---|
| Model | Qwen3-14B (Qwen3 Technical Report, arXiv:2505.09388) |
| License | Apache-2.0 — [licenses/Apache-2.0.txt](licenses/Apache-2.0.txt) |
| Copyright | Qwen Team / Alibaba Cloud |
| Source | [Qwen/Qwen3-14B](https://huggingface.co/Qwen/Qwen3-14B) · weights: [Qwen/Qwen3-14B-GGUF](https://huggingface.co/Qwen/Qwen3-14B-GGUF) |
| File we run | `Qwen3-14B-Q4_K_M.gguf` (9,001,752,960 bytes) |
| SHA-256 | `500a8806e85ee9c83f3ae08420295592451379b4f8cf2d0f41c15dffeb6b81f0` |
| Changes | none — Qwen's official GGUF, unmodified; run by Ollama |
| NOTICE | none in the Qwen repository (Apache-2.0 license text only) |
| Distribution | not distributed — the model runs only on artirfs's own server (see `ops/README.md`); text outputs are not model weights. The license text is kept here so any future distribution is already compliant. |
| Used by | archived/removed — was the Level 0 brain and gate; replaced by the weightless math core |

Verify on the server:

```bash
shasum -a 256 ~/models/Qwen3-14B-Q4_K_M.gguf
# must print the SHA-256 above
```

Trademark: "Qwen" is used only to factually name the model. artirfs is not affiliated with or endorsed by the Qwen team, and no Qwen marks are used as artirfs branding — Apache-2.0 grants no trademark rights.

## Hosted API — DeepSeek teacher (not weights)

- **Used as:** Level 0 teacher chat and drafting assistant, model locked to `deepseek-flash` (DeepSeek V4.1 Flash).
- **Weights:** none downloaded, stored, modified, fine-tuned, embedded or distributed; nothing in this file covers DeepSeek weights because we do not run or ship them.
- **Key flow:** each person uses their own DeepSeek API key; for the web chat/design dock it stays in their browser and goes only to `api.deepseek.com`.
- **Terms:** DeepSeek's Terms of Use, Open Platform Terms of Service and Privacy Policy apply; links checked 2026-12-16 in `docs/compliance/ai-models.md`. No other AI model provider is used for teaching or drafting.
- **Not legal advice:** hosted API use still requires terms/privacy/copyright review; see `docs/compliance/ai-models.md`.
