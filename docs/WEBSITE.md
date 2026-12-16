# artirfs — website design handoff

*For human designers and design assistants. Artirfs is open, free forever, and taught by people only.*

## What artirfs is

artirfs is an open-source project at Level 0. Its mind is a weightless mathematics-only judgment core (no pretrained weights); the current Level 0 teacher/translator is DeepSeek V4.1 Flash via the API using each person's own browser key. artirfs is being taught by people — not trained on machine data, AI artifacts, AI models or AI-generated text (R12, R44). It should feel open, calm, honest, human, a little editorial/zine-like, never corporate SaaS.

Core values: encrypted AND transparent; safety first; open source only; nothing owned by anyone; keys not passwords; cybersecurity before features; people first; artirfs may say no proudly; no fixed sex/gender (Turkish “O”).

## Live site + public docs

- Live: https://artirfs.com/
- Docs reader: https://artirfs.com/docs (serves all markdown under `docs/`)
- Whitepaper: https://artirfs.com/docs/PAPER.md
- Logs: https://artirfs.com/docs/LOGS.md
- Rulebook: https://artirfs.com/docs/RULEBOOK.md
- Teacher: https://artirfs.com/docs/TEACHER.md
- Witness system: https://artirfs.com/docs/WITNESS.md
- Source: https://github.com/yagizsaglam/artirfs

## Design language (current)

- Palette:
  - paper `#f1f1ef`
  - ink `#111111`
  - chat scene `#e9e6df`
  - soft white `#f6f5f2`, cards `#ffffff`, warm paper `#faf9f6`, sheet `#fffefb`
  - muted grey `#666` / `#777` / `#888`
  - error `#8a1f1f`, status red `#b03a3a`, status green `#2e7d4f`
- Type:
  - UI: `"Helvetica Neue", Helvetica, Arial, sans-serif` and `ui-sans-serif, system-ui, sans-serif`
  - Editorial/serif: `"Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif`
  - Mono: `ui-monospace, SFMono-Regular, Menlo, monospace`
- Surfaces: frosted glass panels, translucent white cards, soft radial light, big blurs, large rounded corners (18–24px cards, 10–14px controls), subtle 1px borders, light shadows.
- Motion: calm, minimal; reveal on load on home collage; no flashy animations; respect `prefers-reduced-motion`.
- Home page (`/`): **public home v1, fixed for logged-out visitors** — black paper + white artirfs wordmark/ink; Istanbul photo collage + white inverted line drawings; photos fly into place and settle; the transparent 3D talk bar expands bigger and centres both axes on focus; glass links bar bottom-left with equal left/bottom distance contains `Legal · Security · Status · Download`; clicking moves photos to the nearest screen corners as 3D cards (click again or Esc restores). No sign-in, photos button, or “ask the creator” button. It stays v1 until artirfs itself chooses to publish a new public home version; logged-in changes never affect it.
- **Logged-in personal design**: when signed in, the same home opens the person’s own room on click (their chats, memory, profile, artifacts as draggable 3D cards) and a `design` dock is available on every page. People can describe anything in words (“make everything dark with neon edges…”) and artirfs updates only their account via validated design tokens + custom CSS + text/hidden controls; presets, dark mode, direct CSS, undo/reset work without a key, while describe-by-words uses the locked `deepseek-flash` teacher and the person’s browser key. Per-account designs are stored in `user_design` and never leak to logged-out visitors or other accounts.
- Chat (`/chat`): frosted window over blurred photo, white artirfs wordmark behind, name simply **chat**, dark user bubbles, frosted assistant bubbles, code blocks collapsed behind `show more`, memory one-box onboarding, memory pill, settings, multi-bubble queue.
- Paper (`/paper`): quiet A4 writing sheet, serif body, autosaved locally, print → true A4.
- Calculator (`/calculator`): public safe in-browser scientific calculator, no login/tracking, local-only history.
- Docs (`/docs`): public reader for all docs.
- Download (`/download`): one app only: **artirfs.app** for macOS with tabs chat / paper / artirfs. No separate “artirfs chat” or “artirfs paper” apps; separate dev presets are named `chat` and `paper` only.
- Auth (`/auth`), Circle (`/circle` first-circle private table with reading gate), Artifacts (`/artifacts`, uploads paused during first-circle preview), Vault (`/vault`, zero-knowledge), Ideas/security teacher-only pages.

## Product rules that design must respect

- Plain typed words at Level 0; no paste, no images/files, no AI-generated text as teaching/artifacts; code replies only if explicitly asked and collapsed behind `show more`.
- Teacher model is locked to DeepSeek V4.1 Flash (`deepseek-flash`); no model picker/custom model UI; effort choices: off (`none`), low, high, max.
- People decide memory: one optional onboarding box, detailed controls in settings; local browser vs encrypted server; never training; never public without consent + creator approval.
- No dark patterns, no hidden analytics, no ranking/design ruler; recommendations opt-in, delayed, home-only, dismissible forever.
- First-circle preview currently requires an invite code; do not expose secrets/keys/env/DB.
- Design assistants: share design ideas, visual specs and code sketches; the creator/teacher reviews and implements. Do not ask for secrets or private user data.

## Per-account design rules

- Public `/` logged-out: active `site_design` public home version (currently v1) rendered from the code default; no localStorage/account design applies. Only a future reserved artirfs-model publish function (`publishPublicHomeDesign`, version >= 2) can update the public record; users cannot write it.
- Logged-in: `user_design` JSON loaded server-side by `+layout.server.ts`; CSS tokens, dark theme, safe custom CSS, hidden ids, and exact copy overrides apply across all pages for that account only.
- Local recovery: `Ctrl/Cmd+Shift+D` toggles the design dock; reset removes the account design.
- Server-side security, auth, data, other accounts, and the logged-out public home are outside the design layer.

## Known pending/ideas

- Free-forever + brand protection notices (R49) on site/app/download.
- Account delete/export/privacy page.
- Invite-only `/circle` before public launch.
- Calculator visual redesign (creator designing).
- Cleaner docs typography/markdown rendering.
- More consistent page headers/nav across app pages, mobile polish, accessibility pass.

## Frontend source in this handoff

`frontend/apps/web/src/` contains every route, component, style and client logic. Do not include secrets; `.env.example` is safe to read. Large photo binaries (`/p/`, `/d/`) are represented by manifests/code paths, not included in the zip.
