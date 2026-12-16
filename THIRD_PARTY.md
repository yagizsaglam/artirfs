# artirfs — Third-party models & weights

*Built with DeepSeek with Yagiz*

**R37:** every model or dataset we run is recorded here with its license, source, exact file hash, and any changes. The full license text ships in `licenses/`. Nothing runs without a recorded license.

## Qwen3 14B — artirfs's brain and gate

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
| Used by | the brain (`ollama`) and the dual-model gate (`tools/gate/gate.mjs`) |

Verify on the server:

```bash
shasum -a 256 ~/models/Qwen3-14B-Q4_K_M.gguf
# must print the SHA-256 above
```

Trademark: "Qwen" is used only to factually name the model. artirfs is not affiliated with or endorsed by the Qwen team, and no Qwen marks are used as artirfs branding — Apache-2.0 grants no trademark rights.

Hosted APIs (DeepSeek) are services under their own terms, not self-hosted weights, and are not covered by this file.
