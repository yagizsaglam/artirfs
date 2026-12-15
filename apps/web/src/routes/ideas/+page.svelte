<script lang="ts">
	import { onMount } from "svelte";

	interface IdeaRow {
		id: string;
		message: string;
		createdAt: string;
		reviewedAt: string | null;
		username: string | null;
		displayName: string | null;
	}

	let rows: IdeaRow[] = [];
	let message = "";
	let busy = false;

	async function load() {
		const res = await fetch("/api/ideas");
		if (res.status === 403) {
			message = "teacher only — this page lists the ideas people sent to artirfs";
			rows = [];
			return;
		}
		rows = res.ok ? await res.json() : [];
	}

	async function markReviewed(id: string) {
		busy = true;
		try {
			const res = await fetch(`/api/ideas/${id}/review`, { method: "POST" });
			if (res.ok) await load();
			else message = "could not mark as reviewed";
		} finally {
			busy = false;
		}
	}

	onMount(load);
</script>

<main>
	<h1>ideas</h1>
	<p class="note">what people send through the talk bar — for the teacher to review</p>

	{#if message}<p class="msg">{message}</p>{/if}

	{#if rows.length === 0}
		<p>no ideas yet.</p>
	{:else}
		{#each rows as r (r.id)}
			<article class="idea">
				<div class="head">
					<strong>{r.username ?? r.displayName ?? "anon"}</strong>
					<span class="dim">{new Date(r.createdAt).toISOString().slice(0, 16).replace("T", " ")}Z</span>
					{#if r.reviewedAt}<span class="tag">reviewed</span>{:else}<button onclick={() => markReviewed(r.id)} disabled={busy}>mark reviewed</button>{/if}
				</div>
				<p class="text">{r.message}</p>
			</article>
		{/each}
	{/if}
</main>

<style>
	main {
		max-width: 36rem;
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
	.note {
		color: #888;
		margin: 0;
	}
	.msg {
		color: #b00;
		margin: 0;
	}
	.idea {
		border: 1px solid #ddd;
		border-radius: 6px;
		padding: 0.75rem;
		display: flex;
		flex-direction: column;
		gap: 0.4rem;
	}
	.head {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		font-size: 0.9rem;
	}
	.dim {
		color: #888;
		font-size: 0.8rem;
	}
	.tag {
		background: #e6f4ea;
		color: #1a7f37;
		border-radius: 999px;
		padding: 1px 8px;
		font-size: 0.75rem;
	}
	.text {
		margin: 0;
		white-space: pre-wrap;
	}
	button {
		margin-left: auto;
		padding: 4px 10px;
		border: none;
		border-radius: 999px;
		background: #111;
		color: #fff;
		cursor: pointer;
		font-size: 0.8rem;
	}
	button:disabled {
		background: #999;
	}
</style>
