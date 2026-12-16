<script lang="ts">
	import { onMount } from "svelte";
	import { client } from "#lib/client";
	import type { SessionUser } from "#lib/client";

	interface ArtifactRow {
		id: string;
		sha256: string;
		kind: string;
		mime: string;
		size: number;
		claimedOrigin: string;
		ledgerSeq: number;
		createdAt: string;
		username: string | null;
		displayName: string | null;
		verdicts: { detector: string; aiScore: number | null; modelGuess: string | null }[];
	}

	let user: SessionUser | null = null;
	let rows: ArtifactRow[] = [];
	let message = "";
	let filterKind = "";
	let filterClaim = "";
	let file: File | null = null;
	let claim = "unknown";
	let uploading = false;
	let firstCircle = false;

	async function load() {
		const params = new URLSearchParams();
		if (filterKind) params.set("kind", filterKind);
		if (filterClaim) params.set("claim", filterClaim);
		const res = await fetch(`/api/artifacts?${params.toString()}`);
		rows = res.ok ? await res.json() : [];
	}

	onMount(async () => {
		const { data } = await client.getSession();
		user = data?.user ?? null;
		try {
			const res = await fetch("/api/config");
			if (res.ok) firstCircle = Boolean(((await res.json()) as { firstCircle?: boolean }).firstCircle);
		} catch {
			/* config is optional */
		}
		await load();
	});

	function kindOf(mime: string): string {
		if (mime.startsWith("image/")) return "image";
		if (mime.startsWith("audio/")) return "audio";
		if (mime.startsWith("video/")) return "video";
		if (mime.startsWith("text/")) return "text";
		return "file";
	}

	function humanSize(n: number): string {
		if (n < 1024) return `${n} B`;
		if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
		return `${(n / (1024 * 1024)).toFixed(1)} MB`;
	}

	function shortHash(h: string): string {
		return `${h.slice(0, 10)}…`;
	}

	async function upload() {
		if (!file) return;
		const selected = file;
		uploading = true;
		message = "";
		try {
			const data = await new Promise<string>((resolve, reject) => {
				const reader = new FileReader();
				reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
				reader.onerror = () => reject(new Error("read failed"));
				reader.readAsDataURL(selected);
			});
			const res = await fetch("/api/artifacts", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					kind: kindOf(selected.type),
					mime: selected.type || "application/octet-stream",
					claimedOrigin: claim,
					data
				})
			});
			const body = await res.json();
			if (!res.ok) {
				message = `upload: ${body.error ?? res.status}`;
			} else {
				message = `registered — sha256 ${shortHash(body.sha256)}, ledger seq ${body.ledgerSeq}`;
				file = null;
				await load();
			}
		} catch (err) {
			message = `upload: ${err instanceof Error ? err.message : "failed"}`;
		}
		uploading = false;
	}
</script>

<main>
	<h1>artifacts</h1>
	<p class="note">every upload is hashed and signed into the witness ledger — tagged at birth</p>

	{#if firstCircle}
		<p class="note">first-circle preview: artifact uploads are paused — artirfs is only taught by people here.</p>
	{:else if user}
		<section class="upload">
			<h2>register an artifact</h2>
			<input type="file" onchange={(e) => (file = (e.currentTarget as HTMLInputElement).files?.[0] ?? null)} />
			<label>
				claim:
				<select bind:value={claim}>
					<option value="human">human-made</option>
					<option value="unknown">unknown</option>
				</select>
			</label>
			<p class="note">no AI-made artifacts — artirfs is taught by people only.</p>
			<button onclick={upload} disabled={!file || uploading}>{uploading ? "uploading…" : "register"}</button>
		</section>
	{/if}

	<section class="filters">
		<select bind:value={filterKind} onchange={load}>
			<option value="">all kinds</option>
			<option value="text">text</option>
			<option value="image">image</option>
			<option value="audio">audio</option>
			<option value="video">video</option>
			<option value="file">file</option>
		</select>
		<select bind:value={filterClaim} onchange={load}>
			<option value="">all claims</option>
			<option value="human">human</option>
			<option value="unknown">unknown</option>
		</select>
	</section>

	{#if message}<p class="msg">{message}</p>{/if}

	{#if rows.length === 0}
		<p>no artifacts yet — be the first to register one.</p>
	{:else}
		{#each rows as r (r.id)}
			<article class="artifact">
				<div class="head">
					<span class="kind">{r.kind}</span>
					<span class={`claim ${r.claimedOrigin}`}>{r.claimedOrigin}</span>
					<span class="hash">{shortHash(r.sha256)}</span>
				</div>
				<div class="meta">
					{r.mime} · {humanSize(r.size)} · by <strong>{r.username ?? r.displayName ?? "anon"}</strong> ·{" "}
					{new Date(r.createdAt).toISOString().slice(0, 16).replace("T", " ")}Z · ledger seq{" "}
					<a href="/ledger.json">{r.ledgerSeq}</a>
				</div>
				{#if r.verdicts.length > 0}
					<div class="verdicts">
						{#each r.verdicts as v}
							<span>
								{v.detector}: {v.aiScore === null ? "unknown" : `${(v.aiScore * 100).toFixed(0)}% ai`}
								{v.modelGuess ? ` (${v.modelGuess})` : ""}
							</span>
						{/each}
					</div>
				{/if}
			</article>
		{/each}
	{/if}
</main>

<style>
	main {
		max-width: 40rem;
		margin: 4rem auto;
		padding: 0 1rem;
		font-family: ui-sans-serif, system-ui, sans-serif;
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
	}
	h1 {
		margin: 0;
	}
	h2 {
		font-size: 1rem;
		margin: 0;
	}
	.note {
		color: #888;
		margin: 0;
	}
	.upload,
	.filters {
		display: flex;
		gap: 0.5rem;
		align-items: center;
		flex-wrap: wrap;
		border: 1px solid #ddd;
		border-radius: 6px;
		padding: 0.75rem;
	}
	input,
	select {
		padding: 0.4rem;
		border: 1px solid #ccc;
		border-radius: 4px;
	}
	button {
		padding: 0.5rem 0.75rem;
		border: none;
		border-radius: 4px;
		background: #111;
		color: #fff;
		cursor: pointer;
	}
	button:disabled {
		background: #999;
		cursor: default;
	}
	.msg {
		color: #b00;
		margin: 0;
	}
	.artifact {
		border: 1px solid #ddd;
		border-radius: 6px;
		padding: 0.75rem;
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
	}
	.head {
		display: flex;
		gap: 0.5rem;
		align-items: center;
	}
	.kind {
		background: #eee;
		border-radius: 4px;
		padding: 0.1rem 0.4rem;
		font-size: 0.85rem;
	}
	.claim {
		border-radius: 4px;
		padding: 0.1rem 0.4rem;
		font-size: 0.85rem;
		color: #fff;
	}
	.claim.human {
		background: #1a7f37;
	}
	.claim.ai {
		background: #7f1a5e;
	}
	.claim.unknown {
		background: #666;
	}
	.hash {
		font-family: ui-monospace, monospace;
		font-size: 0.85rem;
		color: #555;
	}
	.meta {
		font-size: 0.85rem;
		color: #555;
	}
	.verdicts {
		font-size: 0.85rem;
		color: #333;
	}
</style>
