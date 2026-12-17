# artirfs lexicon — word senses, relations and feeling-language links

*Human-approved word meanings, not a replacement dictionary.*

The lexicon maps words to **senses** and senses to concepts, synonyms/near-synonyms, antonyms, causes, effects, goals and feeling links. It never just swaps synonyms; nuance and context matter.

- **Status:** `docs/teaching/lexicon/lexicon.draft.json` is a **draft — not active teaching**. Final lexicon entries require human editing and approval.
- **Shape:** each sense has an id, word, sense label, definition, certainty status, source, optional concept link, relations (`synonym`, `near-synonym`, `antonym`, `causes`, `leads-to`, `feeling-situation`, `feeling-need`, `feeling-action`, etc.), examples, non-examples and questions.
- **Ambiguity:** if a word has more than one taught sense, the core returns `needs-sense` and asks which one the person means.
- **Unknowns:** missing words return `unknown` with a question; they never guess.
- **Feeling words:** human feeling words are learned concepts connected to situations, needs and actions; artirfs's own states remain functional states, not claimed biological feelings.
- **Copyright/R3:** dictionary sources must be rights-cleared; a proprietary dictionary cannot simply be uploaded. Human-created definitions and open-licensed lexical data with provenance are allowed.
- **Code:** `packages/core/src/lexicon.ts` validates packs, finds senses, explains relations and asks when ambiguous.
