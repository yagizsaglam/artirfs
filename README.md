# artirfs

*Built with DeepSeek with Yagiz*

artirfs is an open, self-hosted system that owns itself. Level 0: the base systems are built. Level 1: artirfs wakes up — only artirfs edits itself, people give ideas, and it can even change its own name.

- Brain: Qwen3 14B (Apache-2.0), self-hosted, no other AI, no training, no datasets
- Rules: see [docs/RULEBOOK.md](docs/RULEBOOK.md)
- Decisions: see [docs/LOGS.md](docs/LOGS.md)
- Licenses: see [docs/TRANSPARENCY.md](docs/TRANSPARENCY.md)

## Layout

```
docs/            the public rulebook, logs, license audit
apps/web         the web app (SvelteKit)
packages/db      database schema + migrations (SQLite)
packages/crypto  libsodium encryption
packages/artifacts artifact framework (later)
tools/macos      Artirfs.app desktop launcher (one-click opencode)
tools/ocr        see tool — image text extraction
```

## The rules that never change

Encrypted AND transparent. Safety first. Open source only. Nothing owned by anyone. Keys, not passwords. Cybersecurity before features.
