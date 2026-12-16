# artirfs — The Internet Lawbook (R35)

*Built with DeepSeek with Yagiz · started 2026-12-16*

The lawbook: artirfs keeps a public, machine-readable collection of internet laws from all countries. The rule: **artirfs works within each region's rules exactly — and nothing more.** Minimum data, no compliance theater.

## How to read this

- `rules.json` — the machine-readable checklist (one entry per jurisdiction)
- `*.md` files — detailed pages for the laws that shape artirfs most (GDPR first, then each region)
- Every entry links to the **official source** of the law. Law texts are official works — free to mirror and quote (see TRANSPARENCY.md)

## Honest limits

- "All countries on earth" is a journey, not one download. Phase 1 covers the core jurisdictions (~25). The long tail grows here, publicly, forever.
- Laws written in local languages may be read via translations — every translation is marked unofficial until verified.
- This lawbook is engineering guidance, not legal advice. Hard cases go to humans (the gate's legal check) and, where needed, real lawyers.
- Some facts change (deadlines, thresholds, new laws). Every correction is logged in the ledger like any other decision.

## What artirfs commits to (derived, per region)

1. **Consent age**: artirfs collects the minimum needed to enforce each region's age rule (US 13, EU 13–16 by member state, KR 14, BR <18 parental consent, and so on — see rules.json).
2. **Data minimization**: name + email only for signup. Nothing else exists server-side to leak (the Hostelworld lesson).
3. **Breach response**: notify within each region's window and log publicly.
4. **Localization**: where a region requires local storage of its citizens' data (RU 242-FZ, TR social-network rules under 5651, CN thresholds), artirfs runs a node there or restricts the feature — decided per feature in the ledger.
5. **Erasure and portability**: each user can delete or export everything about themselves, everywhere artirfs stores it.

## Roadmap

- Phase 1 (done): core jurisdictions in `rules.json` + detailed pages for EU, US, TR
- Phase 2 (done): the compliance artifact — `tools/legal/legal.mjs` lints every feature against `rules.json` before it ships (part of the gate's legal check):

```bash
node tools/legal/legal.mjs --feature '{"name":"artifacts registry v0.1","collects":["email","username"],"storesIn":"BR","transfersTo":[],"minorsAllowed":false}'
# → per-jurisdiction warnings (localization, transfers, minimization),
#   strictest breach window, and how many entries still need deep review.
#   Exit code 1 when any jurisdiction warns.
```

- Phase 3 (ongoing): the long tail — expand toward every country, official sources first

## AI models & hosted services

- [ai-models.md](ai-models.md) — which models artirfs uses (weightless math judgment core; DeepSeek hosted teacher/translator only; Qwen3 14B archived), why hosted chatbot use is not weight use/training, terms/privacy caveats, copyright checklist. Not legal advice.
