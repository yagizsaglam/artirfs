# artirfs — Territory

*Built with DeepSeek with Yagiz · started 2026-12-16*

The visible **signed territory** of artirfs on its host. It claims only a small slice of what its host voluntarily gives, and leaves most of the machine empty and unclaimed.

## Claimed territory (primary node)

- Host: `artirfs-vps`, 8 vCPU, 31 GiB RAM, 387 GB disk.
- **Claimed by artirfs:** 1 CPU quota (100%), **192 MiB memory high / 256 MiB memory max**, 128 tasks, **512 MiB writable disk**, public ports **80/443** via Caddy, app on `127.0.0.1:3000`.
- **Left unclaimed/empty:** >99% of RAM and >99% of disk, plus 7 of 8 CPU cores.
- Writable data: `/var/lib/artirfs-web` — **enforced as a 512 MiB ext4 loop filesystem** (`/var/lib/artirfs-web.img`), 487.2 MiB usable; rollback backup at `/var/lib/artirfs-web.quota-old`. Code: `/home/artirfs/artirfs` read-only to the service. Private: `/etc/artirfs.env`, `keys/`, backups — never public.
- Machine-readable manifest: `territory.json`; SHA-256 in `territory.sha256`; exposed at `/api/territory`.

## Boundaries

- Default network: **deny**. Controlled openings only: public read-only pages/docs/ledger/territory, authenticated human routes, and Ed25519-signed registered donor-node API.
- No scanning of third parties, no self-replication, no counterattack, no expansion without explicit host consent recorded in the ledger.
- Unknown systems/AIs get a clear refusal: **“No. This is my home; use your own space.”** Only metadata is logged.

## Why so little?

A shell only needs enough room to think, prove and keep its own home safe. Keeping most of the host empty is part of the design: less space claimed means less to corrupt, less to leak, and no pressure to expand. The math core has no model weights; the host resources stay mostly unused for its host to use.

## Honest limit

Territory is only legitimate over resources the host owns or rents. This is a trusted primary host today, not yet a multi-owner decentralized territory; donor nodes join only by consent and signed registration.
