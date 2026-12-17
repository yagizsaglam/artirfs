# lesson draft — world seed 1: machine, network, server, website (2026-12-17)

> **DRAFT — NOT APPROVED. Not teaching yet.** Prepared as an unapproved skeleton for the creator to edit and approve with `tools/teacher/approve.mjs`.

## Machine, data and program

- A **machine/computer** stores data and executes programs. It has memory (working space), persistent storage (files), and a processor that follows instructions.
- **Data** is a recorded difference — numbers, text, bytes, images, signals. A **file** is named stored data. A **program** is a set of instructions; a **process** is a program running in memory.
- A **server** is a program (and the machine running it) that waits for requests and sends responses.
- A **client** is a program that sends requests and uses responses — for example a browser or an app.
- A **network** connects machines so they can exchange bytes. A **protocol** is an agreed set of rules for what messages mean, in what order, and how errors are handled.

## Request and response

1. A client addresses a server using a **URL** (scheme, host name, port/path) and sends a **request** with a method and data.
2. The server receives the request, applies security and permission checks, performs an action, and returns a **response** with a status and body.
3. "No. This is my home; use your own space." is a response from artirfs's shell membrane: the request was refused at the boundary.

## What is a website?

- A **website** is a set of pages and resources (HTML documents, styles, scripts, images, APIs) that a browser fetches from one or more servers and renders for a person.
- A website is **not the same as the server**: the server stores and serves; the browser renders; the person perceives and acts. The same server can host many websites; a website can use many servers.
- HTML describes structure; CSS describes appearance; JavaScript adds behavior in the browser; APIs let the page request data/actions from servers.
- Security boundaries exist at every step: browser isolation, HTTPS, authentication, server permission checks, and the shell membrane. A friendly-looking page is not proof of safety; check where data goes and who is allowed to act.

## What artirfs should practice

1. Answer "what is a server?", "what is a website?", "is a website a server?" and "where does a request go?" using these definitions.
2. Explain why a refusal at the shell is correct even when a client asks nicely.
3. Distinguish what is defined/taught from what is observed (e.g., an actual HTTP response is an observation).
4. Ask when a term or network detail has not been taught.

## Questions for the creator

- Which level of detail is right for the first lesson: person-level or programmer-level?
- Should we teach HTTP status codes and DNS now, or keep the first lesson conceptual?
