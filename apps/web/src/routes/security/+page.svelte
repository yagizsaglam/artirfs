<script lang="ts">
	import { onMount } from "svelte";

	type EventRow = {
		id: string;
		type: string;
		severity: string;
		userId: string | null;
		ip: string | null;
		path: string | null;
		detail: string | null;
		createdAt: string;
		notifiedAt: string | null;
	};

	let events: EventRow[] = [];
	let message = "";
	let loading = true;

	async function load() {
		loading = true;
		message = "";
		const res = await fetch("/api/security/events");
		if (!res.ok) {
			message = "teacher only — security events are visible to the creator/teacher";
			events = [];
		} else {
			const data = (await res.json()) as { events: EventRow[] };
			events = data.events ?? [];
		}
		loading = false;
	}

	onMount(load);
</script>

<svelte:head>
	<title>security — artirfs</title>
</svelte:head>

<main>
	<h1>security events</h1>
	<p class="note">metadata only — no chat messages, API keys or secrets. teacher/creator only.</p>
	<button onclick={load} disabled={loading}>{loading ? "loading…" : "refresh"}</button>
	{#if message}<p class="msg">{message}</p>{/if}
	{#if events.length === 0 && !loading && !message}
		<p class="note">no security events yet.</p>
	{/if}
	{#each events as e (e.id)}
		<article class={`event ${e.severity}`}>
			<div class="head">
				<strong>{e.type}</strong>
				<span>{e.severity}</span>
				<time>{new Date(e.createdAt).toLocaleString()}</time>
			</div>
			<p class="meta">
				user {e.userId ?? "-"} · ip {e.ip ?? "-"} · path {e.path ?? "-"}
				{#if e.notifiedAt} · alerted {new Date(e.notifiedAt).toLocaleTimeString()}{/if}
			</p>
			{#if e.detail}<p class="detail">{e.detail}</p>{/if}
		</article>
	{/each}
</main>

<style>
	main {
		max-width: 48rem;
		margin: 2rem auto;
		padding: 0 1rem 2rem;
		font-family: ui-sans-serif, system-ui, sans-serif;
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
	}
	h1 {
		margin: 0;
	}
	.note,
	.meta {
		color: #777;
		font-size: 0.85rem;
		margin: 0;
	}
	.msg {
		color: #8a1f1f;
	}
	button {
		align-self: flex-start;
		padding: 0.45rem 0.8rem;
		border: 0;
		border-radius: 8px;
		background: #111;
		color: #fff;
		font: inherit;
		cursor: pointer;
	}
	.event {
		border: 1px solid #e2e0da;
		border-left: 4px solid #999;
		border-radius: 10px;
		padding: 0.75rem 0.9rem;
		background: #fff;
	}
	.event.medium {
		border-left-color: #b07812;
	}
	.event.high {
		border-left-color: #8a1f1f;
	}
	.head {
		display: flex;
		gap: 0.75rem;
		align-items: baseline;
		flex-wrap: wrap;
	}
	.head span {
		font-size: 0.75rem;
		text-transform: uppercase;
		color: #777;
	}
	.head time {
		margin-left: auto;
		font-size: 0.78rem;
		color: #888;
	}
	.detail {
		margin: 0.35rem 0 0;
		font-size: 0.85rem;
		color: #333;
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}
</style>
