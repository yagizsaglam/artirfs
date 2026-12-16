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
	<h1>security</h1>
	<section class="rules">
		<h2>hardcoded rules</h2>
		<ul>
			<li><strong>No paste or drop</strong> in Level 0 writing boxes: <code>/chat</code>, the home <code>talk to artirfs</code> bar, ideas-to-creator, and the circle. The app blocks paste/drop events in code and reports attempts as metadata-only security events.</li>
			<li><strong>Plain typed words only:</strong> no files, no images, no code fences in ideas/messages; the server rejects code blocks and invalid control characters.</li>
			<li><strong>Human-taught only:</strong> no AI-generated artifacts as teaching; no datasets; lessons need creator approval before artirfs reads them.</li>
			<li><strong>Keys stay in the browser:</strong> DeepSeek API keys are never stored on the artirfs server; server data uses auth, rate limits and encrypted ciphertext.</li>
			<li class="limit"><strong>Honest limit:</strong> a web page can block paste/drop in the UI, but the server cannot prove whether text was typed or pasted. Server-side checks enforce ownership, validation, rate limits and code/content rules; they are not a keylogger.</li>
		</ul>
	</section>

	<h2 class="events-title">security events</h2>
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
	h2 {
		margin: 0.6rem 0 0;
		font-size: 1rem;
	}
	.events-title {
		margin-top: 1.4rem;
	}
	.rules {
		border: 1px solid #e2e0da;
		border-radius: 10px;
		padding: 0.75rem 0.9rem 0.75rem 1.9rem;
		background: #faf9f6;
	}
	.rules h2 {
		margin: 0 0 0.45rem -1rem;
	}
	.rules ul {
		margin: 0;
		padding-left: 0;
		list-style: none;
		font-size: 0.86rem;
		line-height: 1.5;
	}
	.rules li {
		margin-bottom: 0.4rem;
	}
	.rules li.limit {
		color: #666;
	}
	.rules code {
		font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
		font-size: 0.78rem;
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
