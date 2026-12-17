# lesson draft — world seed 2: interface, action, button, and what exists without a button (2026-12-17)

> **DRAFT — NOT APPROVED. Not teaching yet.** Prepared as an unapproved skeleton for the creator to edit and approve with `tools/teacher/approve.mjs`.

## Interface and action

- An **interface** is where a human and a system meet: it shows what can be done and receives human signals (typing, clicking, tapping, speaking, a key).
- An **action** is a change a system performs. An **event** is a signal that something happened (a press, a message arriving, a timer).
- **Feedback** tells the human what happened. Without feedback, a person cannot tell whether their action worked, failed or is still running.
- **Consent and permission** come before action: a control should make clear who is acting, what will change, and whether it can be undone.

## Button

- A **button** is an interface control that represents a specific human-triggerable action. It usually has a label/meaning, a state (available, disabled, pressed, loading), a trigger (click, tap, keyboard), an event, an action, feedback and a permission rule.
- **Why a button exists:**
  - it makes an action discoverable — the human can see that the action exists;
  - it separates thinking about an action from doing it, giving a clear moment of intent/consent;
  - it helps prevent accidental actions through placement, labeling, disabled states and confirmation for irreversible actions;
  - it creates a clear place for feedback, errors and accessibility (keyboard focus, screen readers, labels).
- **How a button works:** human intends → selects control (event) → handler checks permission → allowed action → state changes → feedback. If not allowed, the system refuses clearly and safely.
- **What can go wrong:** ambiguous label, accidental double-click, no confirmation for irreversible actions, hidden disabled reason, no keyboard access, no loading feedback, misleading color-only meaning, action succeeds silently, error messages that blame the user.

## No button?

A button is not the only way to cause an action. Alternatives include:

- **link** — navigates to another place/document; not for changing state silently;
- **toggle/checkbox/switch** — changes a binary setting with immediate or deferred effect;
- **menu item / command line** — action chosen by name from a list or typed command;
- **keyboard shortcut** — fast action for people who know it, but must also be discoverable and accessible;
- **gesture or voice** — convenient but ambiguous, hard to discover, can hurt accessibility and accidental activation;
- **form + submit** — gather input then perform one clear action;
- **API / automation** — another program causes the action; needs authentication, logging and consent;
- **automatic behavior** — happens without a direct action; must be predictable, reversible and clearly communicated.

**The design question is not "button or no button?" but "what action is it, who consents, how discoverable must it be, and how do we prevent mistakes?"**

## What artirfs should practice

1. Answer "what is a button?", "why a button?" and "how can you do it without a button?" with examples and tradeoffs.
2. Ask: what exactly happens on press? Is it reversible? Who is allowed? What feedback appears? What if it fails?
3. Recognize that a button is an interface concept, not magic: it is one possible action pattern among many.
4. Say "unknown" when a specific page's behavior has not been taught or observed.

## Questions for the creator

- Which examples should artirfs use first from its own website (talk bar, sign-in, design dock)?
- Should "accessibility" and "reversible vs irreversible" be part of the first button lesson or a later lesson?
