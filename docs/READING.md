# artirfs reading — own home, read-only (v0.6)

*Observation, not active teaching. Human-authored concepts and human approval remain required. Historical note: the code/page observations below were captured on the pre-Talk root homepage; the root page is now the Talk v0 interface.*

## What this is

The first step of code/visual understanding is **reading**, not writing. artirfs's teacher/reader tools observe the public homepage in two layers:

1. **Source code graph** — route entry files, reachable modules/components, import edges, external packages; no file contents are copied into the observation.
2. **Rendered page model** — a real headless browser opens the page and records title/URL, viewport, document size, body styles/CSS variables, headings, landmarks, visible controls (label, tag, rect, href, disabled), images and a shallow visible outline.

Everything is **read-only**: no form submission, no login, no account data, no production writes, no secrets.

## Commands

```bash
# against a local preview
pnpm --filter web build
# start the built server on 127.0.0.1:4173 (temp DB) then:
node tools/reading/read-home.mjs --base http://127.0.0.1:4173 --out data/reading
# default also captures mobile 390×844, desktop focus state, and desktop-vs-mobile comparison
# flags: --desktop-only, --focus-selector 'textarea'

# code graph only (no browser)
node tools/reading/read-home.mjs --code-only --out data/reading

# individual tools
node tools/reading/code-reader.mjs --route / --out data/reading/home.code.json
node tools/reading/page-reader.mjs --base http://127.0.0.1:4173 --route / --out data/reading/home.page.json

# ask about an observed element / find code hints (read-only)
node tools/reading/ask-home.mjs --element Legal
node tools/reading/ask-home.mjs --element talk

# trace visual element → source hits → nearby handler/destination bindings
node tools/reading/trace-home.mjs --element Legal
node tools/reading/trace-home.mjs --element talk
node tools/reading/trace-home.mjs --element textarea

# reading schoolroom (cached observation)
node tools/reading/reading-schoolroom.mjs --out data/reading/home.schoolroom.md

# cause candidate for the observed talk-bar change (observed contrast + source lines, not proven cause)
node tools/reading/cause-home.mjs --dir data/reading
# (regenerate home.page.json with typing interaction first if needed):
# node tools/reading/read-home.mjs --base http://127.0.0.1:4173 --out data/reading --type-selector textarea --type-text "reading probe"

# safe local-only interaction observations (never remote/prod)
node tools/reading/page-reader.mjs --base http://127.0.0.1:4173 --type-selector textarea --type-text "reading probe" --out /tmp/type.json
node tools/reading/page-reader.mjs --base http://127.0.0.1:4173 --click-selector 'a[href="/legal"]' --out /tmp/click.json
```

`ask-home.mjs` combines the observed rendered element (label/id/class/tag/href with rect) and literal source locator hits (file + line, no execution). If several elements match, it asks which one; if none match, it returns `unknown` + a question.

`trace-home.mjs` adds nearby source bindings (`onfocus`, `oninput`, `onsubmit`, `href`, etc.) and observed interactions. Those bindings are **candidates**, not proof of cause; the trace note says so. Interactions are refused for any non-local base URL.

Outputs: `data/reading/home.code.json`, `data/reading/home.page.json`, `data/reading/home.mobile.page.json`, `data/reading/home.comparison.json`, `data/reading/home.reading.md` (generated; local observation). The desktop run also focuses the talk textarea (no typing/submit) and records before/after rects as observed interaction.

## What it observed about `/` (local preview, 2026-12-17)

- **Code graph:** 19 source files reached from `+layout.server.ts`, `+layout.svelte`, `+page.svelte`, `app.html`; 18 import edges; 5 Svelte components; 3 server modules; 7 external packages (svelte, better-auth, @artirfs/db, node:crypto, drizzle-orm, zod, argon2).
- **Rendered model (1440×1000):** black body, 28 visible images (collage), no headings; visible controls = talk textarea + `Legal`, `Security`, `Status`, `Download` links; landmarks = `#mark` (artirfs), `form.talk`, `nav.site-links`.
- This is a factual read-only observation; it does not yet claim visual/aesthetic judgement.
- `ask-home.mjs --element Legal` → observed link `"Legal"` at (43.2, 942.8), 29.1×14, source matches in reachable files.
- `ask-home.mjs --element talk` → ambiguous: landmark `form.talk` and control `textarea "talk to artirfs"`; asks which one is meant.
- `ask-home.mjs --element not-a-real-control` → `unknown` + question; no invented element.
- **Desktop vs mobile (local):** document 1440×1008 → 390×852; all 5 controls present in both and all moved; 28 images desktop → 15 mobile; footer links repositioned to (16..153, 816).
- **Observed focus (read-only):** focusing textarea changed `document.activeElement` from body → textarea; its rect and `form.talk` rect did not change in this run. This is an observation; it does not claim which style/event rules cause it.
- **Observed local typing (no submit):** synthetic `"reading probe"` input into the talk textarea changed its rect from 334.2×22 at (552.9, 584.2) to 1008.7×22 at (215.7, 591.2) — the talk bar expanded. Source candidates include `bind:value={ideaText}`, `oninput={resizeTalkInput}`, `onfocus`, and `class:expanded={talkFocused || ideaText.length > 0}`; cause is a candidate, not proven.
- **Observed local click:** clicking `a[href="/legal"]` navigated from `/` to `/legal` (title `legal — artirfs`) in a fresh logged-out browser; no form was submitted.
- **Reading schoolroom:** 5/5 cases passed on cached home observation (`Legal` link trace, `talk` ambiguous ask, textarea focus observation, unknown element ask, cause-not-claimed note).
- **Cause candidate (talk bar):** focus-only changed active element but not class/rect; synthetic typing changed `form.talk` → `talk expanded` and widened container 380.4×44 → 1062.7×58. Source candidates: `class:expanded={talkFocused || ideaText.length > 0}`, `oninput={resizeTalkInput}`, `.talk.expanded { width: var(--talk-expanded-width) }`. Causal status: **candidate** — observed contrast + source lines, not proof; question left to human/test.

## Safety and limits

- Read-only; fresh browser profile; logged-out public homepage only.
- Does not access `.env`, database, accounts, API keys or private pages.
- Visual understanding is currently DOM/styles/geometry — not pixel-level aesthetic judgement by a vision model. Aesthetic criteria ("finished", "good") must be human-taught.
- Reading is not teaching; final concepts/grammar/lessons are human-authored and human-approved.
- Later steps: trace code ↔ rendered elements, ask questions about the page, then tiny sandbox edits with tests (never direct self-modification).
