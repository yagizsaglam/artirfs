# Computer misuse laws — what Sentinel may and may not do

*Status: reviewed (the four laws that bound every scan). Part of the lawbook (R35).*

Sentinel's rule, derived from these laws: **artirfs scans its own surfaces and public advisory feeds freely; it probes third-party systems only with the owner's authorization, recorded and signed into the witness ledger.** Everything else is illegal in essentially every jurisdiction, and artirfs does not do illegal things.

## United States — Computer Fraud and Abuse Act (CFAA), 18 U.S.C. § 1030

- Unauthorized access to a protected computer is a federal crime, civilly and criminally enforceable.
- *Official source:* https://uscode.house.gov/view.xhtml?req=granuleid:USC-prelim-title18-section1030
- What this means: even well-intentioned vulnerability probing without authorization is a violation. Authorized security testing (bug-bounty scope, written permission) is the only legal path.

## United Kingdom — Computer Misuse Act 1990

- Unauthorised access (§1), unauthorised acts with intent (§2), unauthorised modification (§3) — all criminal.
- *Official source:* https://www.legislation.gov.uk/ukpga/1990/18
- Note: §1 covers merely *causing a computer to perform a function* without authorization — scanning itself can be the offence.

## Türkiye — Turkish Criminal Code (Law 5237), arts. 243–246

- Unlawful access to an information system (243), obstruction of the system (244), misuse of bank/card data (245), and data destruction/alteration (244/2) are crimes.
- *Official source:* https://www.mevzuat.gov.tr/mevzuatmetin/1.5.5237.pdf
- Creator's home jurisdiction — the strictest reading applies to every Sentinel action.

## International — Budapest Convention on Cybercrime (CETS 185)

- The treaty that harmonises computer-misuse offences across 60+ signatories; arts. 2–6 criminalise illegal access and interference.
- *Official source:* https://rm.coe.int/1680081561

## Disclosure norms (the legal way to help)

- **ISO/IEC 29147** — vulnerability disclosure process: report privately, give reasonable time, publish after fix.
- **CERT/CC CVD guidelines** — coordinated vulnerability disclosure: 45–90 day fix windows, credit the finder, publish advisory after patch.
- Sentinel follows this: own-surface findings are fixed first and published after; public advisories are read, never triggered.

## The checklist

| Action | Legal? |
|---|---|
| Scan artirfs's own servers and code | Yes — it is our system |
| Read public CVE/OSV/GitHub advisories | Yes — public research |
| Probe a third-party site with the owner's written authorization | Yes — authorization is the law's boundary |
| Probe a third-party site without authorization | **No** — CFAA, CMA 1990, TCK 243, Budapest Convention all criminalise it |
| Rebuild a safer version of a public site's functionality (clean-room, from public output) | Yes — ideas are not property; copying copyrighted content is the line |

Every Sentinel run is signed into the witness ledger with the scan's scope — the permission slip is public.
