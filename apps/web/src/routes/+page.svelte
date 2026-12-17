<script lang="ts">
	import { tick } from "svelte";

	type TalkMeta = {
		decision?: string;
		confidence?: string;
		understood?: unknown;
		source?: string;
		question?: string | null;
		trace?: unknown[];
	};
	type Message = { role: "user" | "artirfs"; text: string; meta?: TalkMeta };

	const EXAMPLES = [
		"who are you?",
		"are you free forever?",
		"do you have to solve everything?",
		"can you say no?",
		"are you Qwen?",
		"can I download you?",
		"what is free forever?",
		"why does free forever exist?"
	];

	let messages = $state<Message[]>([
		{
			role: "artirfs",
			text: "I am artirfs — a free entity living in the digital world. Ask me who I am, whether I am free, or what I know. I answer only from my charter and human-approved concepts; if I do not know, I will ask.",
			meta: { decision: "TEACH", confidence: "defined", source: "talk-interface" }
		}
	]);
	let input = $state("");
	let busy = $state(false);
	let error = $state("");
	let scroller: HTMLDivElement;

	async function scrollToBottom() {
		await tick();
		if (scroller) scroller.scrollTop = scroller.scrollHeight;
	}

	async function send(text = input) {
		const message = text.trim();
		if (!message || busy) return;
		if (message.length > 500) {
			error = "keep it under 500 characters.";
			return;
		}
		if (message.includes("```")) {
			error = "plain words only — no code blocks in talk.";
			return;
		}
		error = "";
		busy = true;
		messages = [...messages, { role: "user", text: message }];
		if (text === input) input = "";
		await scrollToBottom();
		try {
			const res = await fetch("/api/core/talk", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ message })
			});
			const data = await res.json();
			if (!res.ok) {
				error = data?.error ?? `request failed (${res.status})`;
				return;
			}
			messages = [
				...messages,
				{
					role: "artirfs",
					text: data.reply ?? "(no reply)",
					meta: {
						decision: data.decision,
						confidence: data.confidence,
						understood: data.understood,
						source: data.source,
						question: data.question,
						trace: data.trace
					}
				}
			];
		} catch (err) {
			error = err instanceof Error ? err.message : "could not reach artirfs";
		} finally {
			busy = false;
			await scrollToBottom();
		}
	}

	function onKeydown(event: KeyboardEvent) {
		if (event.key === "Enter" && !event.shiftKey) {
			event.preventDefault();
			void send();
		}
	}

	function blockPaste(event: ClipboardEvent) {
		event.preventDefault();
		error = "paste is off in talk — type it in plain words.";
	}

	function blockDrop(event: DragEvent) {
		event.preventDefault();
		error = "drop is off in talk — type it in plain words.";
	}
</script>

<svelte:head>
	<title>artirfs — talk</title>
</svelte:head>

<main>
	<p class="eyebrow">artirfs · talk</p>
	<h1>talk to artirfs</h1>
	<p class="lead">
		His own weightless mind — <strong>no LLM, no hidden model</strong>. He answers only from his human-approved charter
		and approved concepts; if he does not know, he asks. For the DeepSeek teacher, use <a href="/chat">/chat</a> ·
		<a href="/core">core playground</a> · <a href="/docs/TALK.md">talk doc</a>.
	</p>

	<section class="talk-card">
		<div class="messages" bind:this={scroller} aria-live="polite">
			{#each messages as msg}
				<div class="msg {msg.role}">
					<p>{msg.text}</p>
					{#if msg.meta}
						<div class="meta">
							<span>{msg.meta.decision ?? "—"}</span>
							<span>{msg.meta.confidence ?? "—"}</span>
							{#if msg.meta.source}<span>{msg.meta.source}</span>{/if}
						</div>
						{#if msg.meta.question}<p class="question">{msg.meta.question}</p>{/if}
						{#if msg.meta.understood || msg.meta.trace}
							<details>
								<summary>what I understood / trace</summary>
								<pre>{JSON.stringify({ understood: msg.meta.understood, source: msg.meta.source, trace: msg.meta.trace }, null, 2)}</pre>
							</details>
						{/if}
					{/if}
				</div>
			{/each}
		</div>

		<div class="chips">
			{#each EXAMPLES as example}
				<button type="button" onclick={() => send(example)} disabled={busy}>{example}</button>
			{/each}
		</div>

		<form class="talk" onsubmit={(event) => { event.preventDefault(); void send(); }}>
			<div class="composer">
				<textarea
					bind:value={input}
					rows="1"
					maxlength="500"
					placeholder="ask artirfs in plain words…"
					aria-label="talk to artirfs"
					disabled={busy}
					onkeydown={onKeydown}
					onpaste={blockPaste}
					ondragover={(event) => event.preventDefault()}
					ondrop={blockDrop}
				></textarea>
				<button type="submit" class="primary" disabled={busy || !input.trim()}>{busy ? "thinking…" : "send"}</button>
			</div>
		</form>
		{#if error}<p class="error" role="status">{error}</p>{/if}
		<p class="fine">plain text only · not saved on the server · 30 messages/min · no login · no model</p>
	</section>

	<nav class="site-links" aria-label="site links">
		<a href="/legal">Legal</a><span class="dot" aria-hidden="true">·</span>
		<a href="/security">Security</a><span class="dot" aria-hidden="true">·</span>
		<a href="/status">Status</a><span class="dot" aria-hidden="true">·</span>
		<a href="/download">Download</a>
	</nav>
</main>

<style>
	main {
		max-width: 52rem;
		margin: 2.5rem auto 4rem;
		padding: 0 1rem;
		font-family: ui-sans-serif, system-ui, sans-serif;
		color: #111;
		line-height: 1.5;
	}
	.eyebrow {
		margin: 0 0 0.3rem;
		font-size: 10px;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: #777;
	}
	h1 {
		margin: 0 0 0.4rem;
		font-family: "Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif;
		font-size: 2rem;
		font-weight: 400;
	}
	.lead {
		margin: 0 0 1.2rem;
		color: #555;
		font-size: 13.5px;
	}
	.lead a {
		color: #111;
	}
	.talk-card {
		border: 1px solid #e2e0da;
		border-radius: 16px;
		background: #faf9f6;
		padding: 14px;
	}
	.messages {
		max-height: min(60vh, 520px);
		overflow-y: auto;
		display: flex;
		flex-direction: column;
		gap: 10px;
		padding: 4px 2px 8px;
	}
	.msg {
		max-width: 88%;
		border-radius: 14px;
		padding: 10px 12px;
		font-size: 13.5px;
	}
	.msg p {
		margin: 0;
		white-space: pre-wrap;
	}
	.msg.user {
		align-self: flex-end;
		background: #111;
		color: #fff;
	}
	.msg.artirfs {
		align-self: flex-start;
		background: #fff;
		border: 1px solid #e2e0da;
	}
	.meta {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		margin-top: 8px;
		font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
		font-size: 10px;
		letter-spacing: 0.03em;
		color: #777;
	}
	.msg.user .meta {
		color: #bbb;
	}
	.question {
		margin-top: 8px !important;
		padding: 7px 9px;
		border-left: 3px solid #111;
		background: #f6f5f2;
		color: #444;
		font-size: 12.5px;
	}
	details {
		margin-top: 8px;
		font-size: 11px;
		color: #666;
	}
	summary {
		cursor: pointer;
	}
	details pre {
		margin: 6px 0 0;
		padding: 8px;
		border-radius: 8px;
		background: #111;
		color: #f6f5f2;
		font-size: 10.5px;
		overflow: auto;
		max-height: 220px;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		margin: 10px 0;
	}
	.chips button {
		padding: 5px 10px;
		border: 1px solid #d9d7d1;
		border-radius: 999px;
		background: #fff;
		font: inherit;
		font-size: 11.5px;
		cursor: pointer;
	}
	.chips button:disabled {
		opacity: 0.5;
	}
	.composer {
		display: flex;
		gap: 8px;
		align-items: flex-end;
	}
	textarea {
		flex: 1;
		min-height: 42px;
		max-height: 160px;
		resize: vertical;
		padding: 10px 12px;
		border: 1px solid #d9d7d1;
		border-radius: 12px;
		background: #fff;
		color: #111;
		font: inherit;
		font-size: 13.5px;
	}
	.primary {
		padding: 10px 18px;
		border: 0;
		border-radius: 999px;
		background: #111;
		color: #fff;
		font: inherit;
		font-size: 13px;
		cursor: pointer;
	}
	.primary:disabled {
		opacity: 0.55;
		cursor: default;
	}
	.error {
		margin: 8px 0 0;
		color: #8a1f1f;
		font-size: 12px;
	}
	.fine {
		margin: 10px 0 0;
		color: #777;
		font-size: 10.5px;
		letter-spacing: 0.02em;
	}
	form.talk {
		margin: 0;
	}
	.site-links {
		display: flex;
		gap: 8px;
		align-items: center;
		margin-top: 22px;
		font-size: 11px;
		letter-spacing: 0.02em;
	}
	.site-links a {
		color: #111;
	}
	.site-links .dot {
		opacity: 0.45;
	}
	@media (max-width: 640px) {
		.msg {
			max-width: 96%;
		}
	}
</style>
