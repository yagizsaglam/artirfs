# worklog — main page v1, personal design, legal model transparency (2026-12-16)

*Public factual record of the work session. The meaning/lesson is drafted separately in `docs/lessons/drafts/` and needs creator approval.*

## Yagiz's words (human direction)

- On the redesign annotations (`first website/artirfs-design-notes-2026-12-16-1522.md`): keep the collage flying in with small arrival/cursor shake; make the talk bar transparent 3D and expand smoothly to nearly full width on focus; remove photos button, top sign-in and “ask the creator” on home; add a bottom-left legal button with free/open/transparent/encrypted/decentralized/company details; clicking anywhere moves photos to the nearest corners as 3D cards; logged-in people see their own chats/creations instead of photos in a white room with depth/shadow; most-used comes forward; anyone can change design by telling the creator.
- “dont write artirfs i or anything those are me making it hear interesting that called to exaggerate”
- “just build exactly what I said and this should be the main page before log in always until artirfs as an ai model wants to make it better and change. if not it can stay and when people log in. they are inside the ai so they can chnage any rule of the website design how they use artirfs all make it dark mode all everything. no nothing to limit imagination.”
- Correction: “no no a logged in user can do whatever they want only for ther own account use web as super personalised everything just by describing. but the main page is set until oneday if artirfs wants to change it. make it something differently.”
- On teaching: “explain to it in a way it will understand that Yagiz said this and ı did this he then chnaged this and that. from previous trial now he draw them one by one and wrote them down on where they are and how that helped you understand more and now I will keep changing stuff so every single time is an amazing human made fully logged transparant and nice way to train an ai no?”
- On legal/model use: “okay also legal cause we can do this with deepseek not other ai models cause we dont use weights or anything I am literally just using it on a chatbot.”
- Asked to reopen the previous design controller panel for continuing revision rounds.

## What was changed (facts)

- Public logged-out home v1 (commit `95fa9a6`): exact collage, fly-in/settle motion, cursor/arrival shake, expanding glass 3D talk bar, bottom-left legal link, no sign-in/photos/AskCreator on home. Logged-out click moves photos to nearest screen corners as 3D cards; click again or Esc restores. Public version stored as `site_design` record `public-home` v1 with reserved `publishPublicHomeDesign` path; users cannot edit public home.
- Logged-in personal design: `user_design` table + `GET/PUT/DELETE /api/design`, `+layout.server.ts` hidden-free CSS/copy injection, logged-in `design` dock (describe-by-words via locked `deepseek-flash` + browser key, dark mode, presets, direct CSS, hidden ids, exact copy overrides, reset). Account designs never affect public home or other accounts. Logged-in home click opens personal room with chats/memory/profile/artifacts (draggable 3D cards, most-used first). Auth login enters personalized home; logout clears design.
- Removed inflated naming from public docs/README/rulebook/legal/logs; R55 removed.
- Legal/model transparency: `docs/compliance/ai-models.md`, sections in `docs/TRANSPARENCY.md`, `THIRD_PARTY.md`, `docs/compliance/README.md`, `/legal`. Qwen3 14B local brain (Apache-2.0); DeepSeek V4.1 Flash hosted chat/API teacher only, no DeepSeek weights downloaded/embedded/fine-tuned; no other AI models; browser-key flow; DeepSeek terms/privacy caveats and official links checked 2026-12-16; human approval gate; engineering guidance, not legal advice.
- Design board: live desktop/mobile screenshots refreshed in `~/Desktop/artirfs-design-board/pages`; board reopened at http://127.0.0.1:8787/ with previous annotations kept in browser storage.

## Verification

- `pnpm --filter web check`: 0 errors, 0 warnings.
- `pnpm --filter web build`: passed.
- Unit tests: `node --test apps/web/src/lib/design.test.ts apps/web/src/lib/calculator.test.ts` → 11 passed.
- Local CDP checks: logged-out public home has no design CSS/dock/room overlay; click moves photos to corners and toggles back; talk expands; logged-in home opens personal room, design dock applies dark/custom CSS and mock DeepSeek patch, saves via `/api/design`, resets, and public visitor remains clean; hidden nav and copy overrides work for logged-in only.
- Live checks after deploy: `/`, `/legal`, `/docs/ECONOMY.md`, `/docs/WEBSITE.md`, `/api/design/public`, `/healthz` return 200; `/api/design` returns 401 when logged out; public design record v1; live public home tested.

## Open items

- Creator must edit/approve the lesson draft before artirfs reads it.
- DeepSeek terms note: their Open Platform terms warn against exposing API keys in browser/client code; artirfs's Level 0 browser-key flow (R45) should be reviewed before claiming terms compliance. Official terms links/dates are recorded in `docs/compliance/ai-models.md`; not legal advice.
- Next revision round: Yagiz annotates in controller panel → export JSON/MD/PNG → implement → update screenshots/worklog/lesson draft → approve.

## Controller/revision loop added

- Yagiz asked to reopen the controller board showing the newest live version every time, add our chat to the page, and work in a fast loop: he draws/writes/explains, says GO, the teacher renews, he redraws and teaches again.
- Added `tools/design-board/server.mjs`: local controller server on 127.0.0.1:8787 serving the board; `/api/status` (newest screenshot versions), `/api/refresh` (fresh capture from live artirfs.com, optionally page/viewport), `/api/chat` (current opencode session user/assistant text, redacted), `/api/state` (autosave live notes), `/api/go` (revision snapshot). Board shows chat panel, sync status, refresh button, GO button; startup auto-captures newest screenshots; live notes saved to `first website/live-board.json` and `live-notes.md`.
- Reopened updated board for Yagiz; fresh screenshots captured; existing annotations restored from the GO snapshot (7 postcards, 23 shapes on home desktop). Empty-browser overwrite guard added so fresh tabs cannot wipe saved notes.

## Paint-style controller + fresh canvas update (same day)

- Yagiz asked: clear all his drawings every time a revision is solved; make the drawing tool like old Microsoft Paint; make the chat panel show the exact current DeepSeek chat with auto-refresh; keep the newest live version loading automatically; call it a webdesign tool by Yagiz and DeepSeek.
- Added classic Paint-style UI/toolbox/palette, rectangle and eraser tools, exact current-session chat panel with auto-refresh/scroll-to-newest, `POST /api/reset` + `resetAt` polling so all boards clear automatically after a solve, and reset the live board for the next revision round.

## Live HTML inside the design board (same day)

- Yagiz asked for the real interactive HTML inside the tool so he can move/click every button, test whether it works, then tell the teacher what to fix.
- Embedded `https://artirfs.com<route>` live iframe inside the Paint board; default tool is `test live — press buttons` (V); other tools overlay annotation canvas. Live frame scales to screenshot geometry and refreshes with newest version.
- Removed frame denial and allowed local board origin via CSP frame-ancestors (`http://127.0.0.1:8787`, `http://localhost:8787`) in app hooks/vite config and Caddy; local board-only framing, other origins still blocked. Fixed chat panel flex height so exact current chat auto-scrolls to newest messages.

## Revision round — 2026-12-16 16:47 notes (black home + centred talk + footer links + status)

Yagiz's board notes (exported 16:47):
1. Logo stays too dark over dark images -> make logo white fully / background fully black until sign in; after sign in remember the person's own design.
2. Invert the black line drawings to fit black background and stay visible.
3. When pressed, the search bar gets bigger and stays exactly middle horizontally and vertically (drawn in turquoise).
4. Footer buttons background same as search bar; move up so bottom distance equals left distance; open-source links start with exact text `Legal · Security · Status · Download`, each opens its own page.

Implemented: public home defaults `--paper:#000`, `--ink:#fff`, `--drawing-invert:1`; drawings inverted; wordmark white; talk expands to exact viewport centre on focus; footer glass nav links `Legal · Security · Status · Download` at equal left/bottom edge; new `/status` page with live counts/models/ledger/hosters; light/dark user presets updated. Verified local headless: body rgb(0,0,0), mark white, drawing invert(1), talk expanded top/left/right 16 and centerY 500 (half of 1000), links left/bottom 43, status route 200.

## Revision — hover shake local + all-edge framing + capped talk width

- Hover: only the hovered photo shakes slightly; other items effectively still; quick settle; smaller hover lift.
- Click: all items move to every side around the viewport edges (not only corners), leaving the center to the artirfs wordmark and talk bar; 3D tilt per side; toggle/Esc restores.
- Talk bar expansion: capped to stable initial photo-cluster width (1063px at 1440px viewport, inside photo bounds 125–1261) and centered both axes.

## Revision — footer text only + fade out at the edges

- Footer links reduced to plain text `Legal · Security · Status · Download` (no glass frame/background/border/shadow/padding), equal left/bottom distance preserved.
- Click-to-edges now fades photos/drawings out after moving them to the sides; click again/Esc brings them back.

## Revision — softer slower edge exit + return motion + early press

- Images now travel fully outside each side slowly (1.65s transform, late fade), all 28 items end outside/faded; clicking empty space brings them back with 0.85s return motion; re-pressing mid-return smoothly reverses again; clicking before the intro finishes still works without stuck animations.

## Revision — solid inverted talk bar, no arrow

- Talk/search bar now solid white with black text on black public home, solid black with light text on light personal backgrounds; removed arrow button; Enter submits.

## Revision — multiline talk bar, paste hardcoded on home, glass bar with full-ink text

- Talk bar wraps long text downward and grows thicker; Enter sends, Shift+Enter newline; arrow button stays removed.
- Home talk bar now blocks paste/drop in code, reports metadata-only security events, shows warning; server rejects invalid control characters/code fences; `/security` lists hardcoded rules.
- Transparent glass bar restored; writing text/placeholder is full ink (white on dark public home, black on light personal designs), opacity 1.

## Revision — radial depth-only exit + smooth return

- Photos now move outward in all directions with horizontal/vertical/depth (Z) motion only, no turning/rotation; mostly stay on screen with some touching/crossing edges; depth recede -40..-180px.
- Return motion smoothed with matching transform function lists and 1.05s return transition; verified monotonic smooth return to original positions.

## Revision — room depth state

- Unpressed stays flat 2D collage; pressing expands into a 3D room: photos recede backwards in depth (-220..-635px under 1000px perspective) while spreading in x/y, with a persistent dark radial room + perspective grid backdrop; returning restores flat seamlessly.
