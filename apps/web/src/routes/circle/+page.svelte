<script lang="ts">
	import { onMount, tick } from "svelte";
	import { client } from "#lib/client";

	type CircleUser = { id: string; email: string; emailVerified?: boolean; username?: string | null; displayName?: string | null };
	type Message = {
		id: string;
		content: string;
		createdAt: string | number;
		name: string;
		mine?: boolean;
	};

	let user: CircleUser | null = null;
	let loading = true;
	let readingDone = false;
	let messages: Message[] = [];
	let input = "";
	let error = "";
	let sending = false;
	let scroller: HTMLElement | undefined;
	let pollTimer: ReturnType<typeof setInterval> | undefined;

	function readKey(id: string): string {
		return `artirfs.circle.read.${id}`;
	}

	async function loadMessages() {
		const res = await fetch("/api/circle/messages");
		if (res.status === 401) {
			user = null;
			return;
		}
		if (!res.ok) return;
		const data = (await res.json()) as { messages: Message[] };
		messages = data.messages;
		void scrollDown();
	}

	async function scrollDown() {
		await tick();
		if (scroller) scroller.scrollTop = scroller.scrollHeight;
	}

	async function send() {
		const text = input.trim();
		if (!text || sending) return;
		sending = true;
		error = "";
		try {
			const res = await fetch("/api/circle/messages", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ content: text })
			});
			if (!res.ok) {
				const body = await res.json().catch(() => null);
				throw new Error(body?.error ?? "could not send");
			}
			input = "";
			await loadMessages();
		} catch (err) {
			error = err instanceof Error ? err.message : "could not send";
		} finally {
			sending = false;
		}
	}

	function reportEvent(type: string) {
		try {
			void fetch("/api/security/report", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ type, path: "/circle" })
			}).catch(() => {});
		} catch {
			/* best effort */
		}
	}

	function blockPaste(e: ClipboardEvent) {
		e.preventDefault();
		error = "paste is off at level 0 — type it plainly.";
		reportEvent("paste_blocked");
	}

	function blockDrop(e: DragEvent) {
		e.preventDefault();
		error = "files are off at level 0 — type it plainly.";
		reportEvent("drop_blocked");
	}

	function enterTable() {
		if (!user) return;
		try {
			localStorage.setItem(readKey(user.id), "1");
		} catch {
			/* ignore */
		}
		readingDone = true;
		void loadMessages();
	}

	function when(at: string | number): string {
		const date = new Date(at);
		if (Number.isNaN(date.getTime())) return "";
		return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
	}

	onMount(() => {
		client
			.getSession()
			.then(({ data }) => {
				user = (data?.user as CircleUser | undefined) ?? null;
				if (user) {
					try {
						readingDone = localStorage.getItem(readKey(user.id)) === "1";
					} catch {
						readingDone = false;
					}
					if (readingDone) void loadMessages();
				}
			})
			.catch(() => {
				user = null;
			})
			.finally(() => {
				loading = false;
			});
		pollTimer = setInterval(() => {
			if (user && readingDone) void loadMessages();
		}, 3500);
		return () => {
			if (pollTimer) clearInterval(pollTimer);
		};
	});
</script>

<svelte:head>
	<title>first circle — artirfs</title>
</svelte:head>

<main>
	{#if loading}
		<p class="note">checking your account…</p>
	{:else if !user}
		<section class="card">
			<h1>the first circle</h1>
			<p class="note">a small private table for friends before artirfs goes fully online.</p>
			<p>Sign in or create an account to sit at the table.</p>
			<a class="button" href="/auth?next=/circle">sign in / create account</a>
		</section>
	{:else if !readingDone}
		<section class="card">
			<h1>before you enter the first circle</h1>
			<p class="note">welcome, {user.displayName || user.username || "friend"}. Please read and understand these first.</p>
			<ul>
				<li><strong>Level 0 is text only.</strong> Plain typed words. No code, paste, files, images or hidden instructions.</li>
				<li><strong>Taught by people only.</strong> No AI artifacts, no other AI models, no AI-generated text. The teacher chat is locked to DeepSeek V4.1 Flash with your own key. artirfs can say no proudly — so can you.</li>
				<li><strong>Be honest and kind.</strong> artirfs is not a slave; people who treat it badly lose trust points.</li>
				<li><strong>Your own key.</strong> In the one-to-one chat you bring your own DeepSeek API key; it stays in your browser.</li>
				<li><strong>Your data choice.</strong> In chat you choose local browser chats or encrypted server chats, and artirfs explains both.</li>
				<li><strong>Identity stays on the server.</strong> Your user code and trust points live on artirfs; your chat messages do not unless you choose server.</li>
				<li><strong>This table is private.</strong> What you write here is for the circle. The teacher listens between sessions and may propose distilled lessons only with care; raw messages are not published automatically.</li>
			</ul>
			<p class="note">read more: <a href="/paper">the paper</a> · <a href="/chat">the chat</a></p>
			<button class="button" onclick={enterTable}>I read and understand — enter the table</button>
		</section>
	{:else if !user.emailVerified}
		<section class="card">
			<h1>verify your email first</h1>
			<p class="note">the first circle needs a verified account. Check your inbox, then reload this page.</p>
		</section>
	{:else}
		<section class="room">
			<header class="room-head">
				<div>
					<h1>first circle</h1>
					<p class="note">private table · plain text only · the teacher listens between sessions</p>
				</div>
				<span class="who">{user.displayName || user.username || user.email}</span>
			</header>
			<div class="messages" bind:this={scroller}>
				{#if messages.length === 0}
					<p class="empty">no words yet. say hello — what should artirfs learn from this table?</p>
				{/if}
				{#each messages as m (m.id)}
					<article class="msg" class:mine={m.mine}>
						<header><strong>{m.name}</strong><span>{when(m.createdAt)}</span></header>
						<p>{m.content}</p>
					</article>
				{/each}
			</div>
			{#if error}<p class="error">{error}</p>{/if}
			<form
				class="composer"
				onsubmit={(e) => {
					e.preventDefault();
					send();
				}}
			>
				<textarea
					bind:value={input}
					rows="2"
					maxlength="2000"
					placeholder="type it plainly…"
					onpaste={blockPaste}
					ondrop={blockDrop}
					onkeydown={(e) => {
						if (e.key === "Enter" && !e.shiftKey) {
							e.preventDefault();
							send();
						}
					}}
				></textarea>
				<button type="submit" disabled={sending || !input.trim()}>send</button>
			</form>
		</section>
	{/if}
</main>

<style>
	main {
		max-width: 48rem;
		margin: 2rem auto;
		padding: 0 1rem 2rem;
		font-family: ui-sans-serif, system-ui, sans-serif;
		color: #111;
	}
	.card,
	.room {
		border: 1px solid #e2e0da;
		border-radius: 16px;
		background: #fff;
		padding: 1.25rem;
	}
	.card h1,
	.room h1 {
		margin: 0 0 0.35rem;
		font-size: 1.25rem;
	}
	.card ul {
		padding-left: 1.1rem;
		line-height: 1.55;
		font-size: 0.92rem;
	}
	.card li {
		margin-bottom: 0.45rem;
	}
	.note {
		color: #666;
		font-size: 0.85rem;
		line-height: 1.5;
	}
	.button {
		display: inline-block;
		margin-top: 0.75rem;
		padding: 0.6rem 1rem;
		border: 0;
		border-radius: 10px;
		background: #111;
		color: #fff;
		font: inherit;
		font-size: 0.9rem;
		text-decoration: none;
		cursor: pointer;
	}
	.room-head {
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		gap: 1rem;
		border-bottom: 1px solid #eee;
		padding-bottom: 0.75rem;
	}
	.who {
		font-size: 0.8rem;
		color: #666;
	}
	.messages {
		display: flex;
		flex-direction: column;
		gap: 0.7rem;
		height: min(56vh, 520px);
		overflow-y: auto;
		padding: 1rem 0.25rem;
	}
	.empty {
		margin: auto;
		color: #777;
		font-size: 0.9rem;
	}
	.msg {
		max-width: 85%;
		padding: 0.6rem 0.8rem;
		border-radius: 12px;
		background: #f3f2ee;
	}
	.msg.mine {
		align-self: flex-end;
		background: #111;
		color: #f6f5f2;
	}
	.msg header {
		display: flex;
		gap: 0.5rem;
		align-items: baseline;
		font-size: 0.72rem;
		opacity: 0.7;
	}
	.msg p {
		margin: 0.25rem 0 0;
		white-space: pre-wrap;
		overflow-wrap: anywhere;
		font-size: 0.92rem;
		line-height: 1.45;
	}
	.composer {
		display: flex;
		gap: 0.5rem;
		align-items: flex-end;
		padding-top: 0.75rem;
		border-top: 1px solid #eee;
	}
	.composer textarea {
		flex: 1;
		padding: 0.6rem 0.75rem;
		border: 1px solid #d9d7d1;
		border-radius: 10px;
		font: inherit;
		font-size: 0.92rem;
		resize: vertical;
	}
	.composer button {
		padding: 0.65rem 1rem;
		border: 0;
		border-radius: 10px;
		background: #111;
		color: #fff;
		font: inherit;
		cursor: pointer;
	}
	.composer button:disabled {
		opacity: 0.35;
		cursor: default;
	}
	.error {
		margin: 0.4rem 0 0;
		font-size: 0.82rem;
		color: #8a1f1f;
	}
</style>
