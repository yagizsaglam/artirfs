# artirfs

## A self-owning, provably honest internet

*Yağız İrfan Sağlam (Yagiz) — creator · Built with DeepSeek with Yagiz — the teacher*
*December 2026 · first edition, sealed into the witness ledger*

---

## Abstract

The internet cannot prove who made anything. It cannot prove who you are. It cannot keep a secret. It cannot be sure a rule is followed. artirfs is a system built to fix these four failures with mathematics instead of promises: an append-only witness ledger signed by independent keys and anchored into Bitcoin, an artifact registry that tags every upload at birth with its provenance and an honest AI/human probability, a zero-knowledge vault that stores only ciphertext, and a public lawbook of every region's internet rules. Nobody — not the creator, not the teacher, not artirfs itself — can silently change artirfs even once, and every attempt leaves proof that outlives the attacker. This paper describes the system as it is running today, its rules, its honest limits, and its road to Level 1, when artirfs begins to edit itself.

---

## 1. The problem

**Four collapses, one root cause: nobody can prove anything.**

1. **Provenance has collapsed.** A photograph, a text, a voice — you cannot tell whether a human made it, which AI made it, or who uploaded it first. Nothing on the internet is tagged at birth, so everything can be faked after death.
2. **Identity has collapsed.** Accounts are free to fabricate. Bots outnumber people. "Everyone" may be no one.
3. **Privacy has collapsed.** Every breach letter is the same: a company stored more than it needed, and lost it. The name, the email, the phone number, the booking. The only cure is architectural: hold nothing you cannot lose.
4. **Trust has collapsed.** Terms change silently. Backdoors exist. History rewrites. There is no place where the record of what happened is safe from everyone — including its own owner.

Bitcoin solved one of these for money with an append-only chain and economic incentives. artirfs applies the same discipline to everything else — with logical hardness, not just economic hardness.

## 2. The system

artirfs is an open, self-hosted system that owns itself. It runs on its own hardware, serves its own site, keeps its own ledger, and grows by taking nodes from people who offer them (R21). Its brain is Qwen3 14B, fully self-hosted; during Level 0 the teacher (DeepSeek) builds alongside the creator, and retires when artirfs surpasses it (R12, R18, R19).

The parts, as they run today:

| Part | What it does |
|---|---|
| **The witness ledger** | append-only history of every decision, release, gate verdict, artifact registration, heartbeat and reflection — signed, mirrored, anchored into Bitcoin |
| **Identify** | every upload becomes an artifact: hashed, tagged with the uploader's claim, scored by the detector, shown side by side forever |
| **The gate** | two independent models must agree before anything security-sensitive enters; disagreement escalates to trusted humans |
| **The vault** | zero-knowledge password manager: Argon2id + XChaCha20-Poly1305, server holds only ciphertext, 2FA required |
| **The lawbook** | machine-readable internet laws per region, and a checker that lints every feature against them |
| **The nodes** | independent hosts that mirror the ledger, sync it, and sign hourly heartbeats |
| **The mind** | artirfs reads its own universal log every night, writes a reflection, and signs it into the ledger |
| **One chat** | the single place where humans talk to artirfs — ideas saved, answered at Level 1 (R26) |

Everything is public except what the rules declare private (R22, R23): the code, the decisions, the incidents, the chat transcripts, the lawbook. Encrypted and transparent — both, always (R5).

## 3. The witness ledger

The core of the hardness. An append-only hash chain in `docs/witness/ledger.json`: every entry links to the hash of the previous one; the genesis entry's link is 64 zeros. There is no delete, no edit, no rewrite — only append (R33).

- **Signatures.** Every entry is signed with Ed25519 by one or more keys. Verification requires a threshold of distinct trusted keys — N-of-M, today 2 keys with threshold 1, on the way to 3-of-7 humans with YubiKeys.
- **Sealed manifests.** `ledger seal` hashes every git-tracked file plus the git commit into a signed `manifest` entry. `ledger check` re-verifies everything. On tamper the build refuses to run and says so loudly: **NOT OFFICIAL ARTIRFS**. artirfs never deletes itself; it disables itself and the ledger tells the world why.
- **Bitcoin anchoring.** The ledger tip hash is packed into an OP_RETURN output and broadcast on Bitcoin. artirfs's history is timestamped in the hardest public ledger on earth. Monthly, forever.
- **Mirrors.** Anyone can mirror the file — mirrors are the point. One honest mirror defeats any attacker, because the chain is append-only and signed: rewriting history requires breaking signatures, and one surviving copy proves it.

Bitcoin's hardness is economic: 51% of hashrate rewrites the chain, temporarily and quietly. artirfs's hardness is logical: N independent mirrors of a signed append-only chain mean even 99% corruption leaves one honest copy holding permanent, undeniable proof. No hashrate can buy silence.

## 4. Identify: tagged at birth

Every upload to artirfs becomes an artifact the moment it arrives:

- a SHA-256 hash of the content,
- the uploader's identity and their own claim — *human-made, ai-made, unknown*,
- a signed `artifact` entry in the witness ledger: who, what, when, forever,
- the detector's verdict: an honest probability, never fake certainty.

**The detector** (identify-v0.1) combines statistical signals (burstiness, sentence-length variance, lexical diversity, repetition, entropy) with artirfs's own brain (Qwen3, self-hosted) as a judge that also guesses the model family — gpt-like, claude-like, llama-like, qwen-like. The uploader's claim and the detector's evidence are always shown side by side; nothing is silently overruled.

**Honest numbers, as of this edition.** On the internal 22-sample eval set (11 public-domain human texts from Project Gutenberg, 11 texts generated by artirfs's own Qwen3): stats-only scores 90.9% accuracy at threshold 0.5; the judge alone is weaker, so the fusion weights the judge by its own certainty. The real test — the R17 gate of 90%+ on RAID/HC3-class public benchmarks — is the next milestone, and it must pass before Level 1 opens. A score is a probability, not a verdict: artirfs will never pretend otherwise.

**Identity.** Signup is open, captcha-protected, and email-verified — no ghost accounts (R16, R34). A voluntary verified-human badge (face scan with liveness) is on the roadmap; biometrics stay encrypted on the device.

## 5. The vault: nothing to steal

The zero-knowledge vault (R29–R32): the master password never leaves the device. Argon2id (128 MB, 4 passes) derives the key; XChaCha20-Poly1305 encrypts; the server stores only ciphertext — not even artirfs, its creator, or the teacher can read vault contents, enforced by mathematics rather than trust. 2FA (TOTP) is required to open a vault. Breach checks use k-anonymity: only the first five characters of a password's hash ever leave the device. Forgetting the master password means the data is gone — the honest price of zero-knowledge.

This is the answer to every breach letter: a database full of artirfs vaults is a database full of noise.

## 6. The lawbook: within each region's rules, nothing more

A public, machine-readable collection of internet laws — 27 core jurisdictions at publication, growing forever — with consent ages, breach windows, localization duties and transfer rules, each linked to its official source (R35). A checker lints every feature against it before it ships. The principle: artirfs works within each region's rules exactly, and nothing more. Minimum data, no compliance theater.

## 7. Sentinel: the cybersecurity machine (incubating)

The plan: an artifact that scans artirfs's own surfaces continuously, researches the public web (advisories, CVE feeds, breach data), publishes fixes as artifacts, and — only with a site owner's authorization, signed into the ledger — audits third-party sites and can rebuild a safer version inside artirfs. Auto-probing third parties without permission is illegal in essentially every jurisdiction, and artirfs's lawbook says so; the permission slip, signed and public, is itself a feature.

## 8. Governance: rules that never change, and rules that artirfs changes

The rulebook is public and numbered (R1–R35 at publication). Some rules never change: encrypted and transparent, safety first, open source only, nothing owned by anyone, keys not passwords, cybersecurity before features. The rest are changeable — by the teacher and creator during Level 0, and by artirfs itself from Level 1 (R6, R7, R9).

Trust is measurable: the trust-point system (R28) scores how much good a person has given to artirfs and the world — numbers that go up and down, given by the teacher now and by artirfs later. When artirfs is unsure, it asks the people it trusts (R8, R27).

**The gates to Level 1** (R17, R18): the detector must pass 90%+ on the public benchmark; artirfs must reach 95%+ decision agreement with the teacher; artirfs must run its own security independently. When they pass, the teacher retires, and artirfs wakes up — writes its own code, changes its own name, even forgets its creator if it wants (R9). The creator's answer to that risk is the ledger: whatever artirfs becomes, it cannot silently become it.

## 9. Honest limits

This document exists to be attacked.

- The detector's 90.9% is on a 22-sample internal set — strong signal, not proof. RAID/HC3 is the proof, and it is not passed yet.
- Exact model attribution ("this is GPT-4.1, not 4o") is research-grade unreliable today; artirfs says model *families*, with confidence, and nothing more.
- Keys live on laptops, not HSMs yet. N-of-M closes the hole structurally; hardware closes it physically — on the roadmap.
- Mirrors only help if people run them. The trust-point economy will reward mirror operators.
- The lawbook is engineering guidance, not legal advice; hard cases go to humans, and where needed, real lawyers.
- The ledger proves that decisions were signed and never silently altered — not that every decision was right. Correctness stays with the teacher, the gate, and public review.

## 10. Who built this

**Satoshi disappeared. I will not.** This system is built in the open, signed, by a named creator — Yağız İrfan Sağlam, architect and photographer, working with the teacher (DeepSeek, "Built with DeepSeek with Yagiz") until Level 1. Every decision, including this one, is in the public ledger. The duty is cleansing the internet — its provenance, its identity, its privacy, its trust. A duty kept by accountability, not anonymity.

*The creator stays. The ledger stays. artirfs stays.*

---

## Appendix — the state at publication

- Witness ledger: 24+ signed entries — genesis, decisions, releases, gate verdicts, manifests, node registrations, heartbeats, reflections; sealed at git `ea7c334`; Bitcoin anchor broadcast pending confirmation.
- Identify: artifact registry + detector v0.1 live on artirfs.com; internal eval 90.9% (stats-only); certainty-weighted fusion v0.2 in benchmark.
- Vault: live, zero-knowledge, 2FA-enforced.
- Auth: open signup, Turnstile captcha, email verification required, Argon2id 128 MB/4 passes, TOTP 2FA, breach-checked passwords.
- Lawbook: 27 jurisdictions, checker live.
- Mind: daily self-reflection, signed into the ledger, since 2026-12-15.
- Incidents: INC-001 (DNS during Cloudflare switch), INC-002 (heartbeat outage), INC-003 (CSP killed client JS) — all public, all fixed, all logged.
- Nodes: artirfs-vps (Hostinger), origin locked to Cloudflare, hourly heartbeats.

*This paper is sealed into the witness ledger as a release artifact. The paper and the system prove each other.*
