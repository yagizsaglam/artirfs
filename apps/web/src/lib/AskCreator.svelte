<script lang="ts">
	import { onMount } from "svelte";
	import { client } from "#lib/client";
	import type { SessionUser } from "#lib/client";

	let open = false;
	let user: SessionUser | null = null;
	let checked = false;
	let text = "";
	let busy = false;
	let sent = false;
	let note = "";
	let pasteBlocked = false;
	let pasteTimer: ReturnType<typeof setTimeout> | undefined;
	let sentTimer: ReturnType<typeof setTimeout> | undefined;
	let box: HTMLTextAreaElement | undefined;

	function toggle() {
		open = !open;
		note = "";
		if (open) setTimeout(() => box?.focus(), 40);
	}

	function reportEvent(type: string) {
		try {
			void fetch("/api/security/report", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ type, path: "/ideas-widget" })
			}).catch(() => {});
		} catch {
			/* best effort */
		}
	}

	function notePaste(kind: "paste_blocked" | "drop_blocked") {
		const first = !pasteBlocked;
		pasteBlocked = true;
		if (pasteTimer) clearTimeout(pasteTimer);
		pasteTimer = setTimeout(() => (pasteBlocked = false), 2600);
		if (first) reportEvent(kind);
	}

	function blockPaste(e: ClipboardEvent) {
		e.preventDefault();
		notePaste("paste_blocked");
	}

	function blockBeforeInput(e: InputEvent) {
		const type = e.inputType ?? "";
		if (type.startsWith("insertFromDrop")) {
			e.preventDefault();
			notePaste("drop_blocked");
		} else if (type.startsWith("insertFromPaste") || type === "insertFromYank") {
			e.preventDefault();
			notePaste("paste_blocked");
		}
	}

	function blockDrop(e: DragEvent) {
		e.preventDefault();
		notePaste("drop_blocked");
	}

	async function send() {
		const message = text.trim();
		if (!message || busy) return;
		busy = true;
		note = "";
		try {
			const res = await fetch("/api/ideas", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ message })
			});
			if (res.status === 401) {
				user = null;
				note = "sign in first — then your idea goes to the creator.";
				return;
			}
			if (!res.ok) {
				const body = await res.json().catch(() => null);
				note = body?.error === "verify your email first" ? "verify your email first — then send it." : "could not send the idea — try again.";
				return;
			}
			text = "";
			sent = true;
			if (sentTimer) clearTimeout(sentTimer);
			sentTimer = setTimeout(() => (sent = false), 3200);
		} catch {
			note = "could not send the idea — check your connection.";
		} finally {
			busy = false;
		}
	}

	onMount(() => {
		client
			.getSession()
			.then(({ data }) => {
				user = data?.user ?? null;
				checked = true;
			})
			.catch(() => {
				user = null;
				checked = true;
			});
		return () => {
			if (pasteTimer) clearTimeout(pasteTimer);
			if (sentTimer) clearTimeout(sentTimer);
		};
	});
</script>

<div class="ask-wrap" data-artirfs-id="ask-creator">
	{#if open}
		<button type="button" class="ask-veil" aria-label="close ideas to creator" onclick={() => (open = false)}></button>
		<dialog open class="ask-panel" aria-label="ideas to creator">
			<header>
				<div>
					<p class="eyebrow">level 0 · to the creator</p>
					<h2>ideas to creator</h2>
				</div>
				<button type="button" class="close" onclick={() => (open = false)} aria-label="close">×</button>
			</header>
			<p class="lead">
				plain typed words only. no paste, no code, no files, no images. nothing is built or shared
				without the creator seeing it first.
			</p>
			{#if checked && !user}
				<p class="signin-note">
					<a href="/auth">sign in</a> to send your idea to the creator.
				</p>
			{/if}
			<textarea
				bind:this={box}
				bind:value={text}
				onbeforeinput={blockBeforeInput}
				onpaste={blockPaste}
				ondragover={blockDrop}
				ondrop={blockDrop}
				maxlength="2000"
				rows="4"
				placeholder="describe the idea in your own words…"
				aria-label="idea for the creator"
				disabled={busy}
			></textarea>
			<div class="foot">
				<span class="count">{text.length}/2000</span>
				{#if pasteBlocked}<span class="paste-note">paste is off at level 0 — type it.</span>{/if}
			</div>
			{#if note}<p class="note">{note}</p>{/if}
			{#if sent}<p class="sent">sent to the creator — only the creator sees it.</p>{/if}
			<button
				type="button"
				class="send"
				onclick={send}
				disabled={busy || !text.trim() || (checked && !user)}
			>
				{busy ? "sending…" : "send idea"}
			</button>
		</dialog>
	{/if}

	<button
		type="button"
		class="ask-tab"
		class:open
		class:sent
		onclick={toggle}
		aria-expanded={open}
		aria-haspopup="dialog"
		title="ideas to creator"
	>
		<span class="dot" aria-hidden="true"></span>
		<span class="labels" aria-hidden="true">
			<span class="lbl lbl-ask">ask the creator</span>
			<span class="lbl lbl-ideas">ideas to creator</span>
		</span>
	</button>
</div>

<style>
	.ask-wrap {
		position: fixed;
		z-index: 1200;
		right: 18px;
		bottom: 84px;
		font-family: "Helvetica Neue", Helvetica, Arial, sans-serif;
	}
	.ask-veil {
		position: fixed;
		inset: 0;
		z-index: -1;
		padding: 0;
		border: 0;
		background: rgba(20, 20, 20, 0.1);
		backdrop-filter: blur(2px);
		-webkit-backdrop-filter: blur(2px);
		cursor: default;
	}
	.ask-tab {
		position: relative;
		display: inline-flex;
		align-items: center;
		gap: 8px;
		height: 40px;
		padding: 0 16px;
		overflow: hidden;
		border: 1px solid rgba(255, 255, 255, 0.65);
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.66);
		backdrop-filter: blur(24px) saturate(1.25);
		-webkit-backdrop-filter: blur(24px) saturate(1.25);
		box-shadow:
			0 1px 0 rgba(255, 255, 255, 0.7) inset,
			0 14px 34px -18px rgba(0, 0, 0, 0.5);
		font: inherit;
		font-size: 12px;
		letter-spacing: 0.02em;
		color: #111;
		cursor: pointer;
		transition:
			background 0.25s ease,
			color 0.25s ease,
			box-shadow 0.25s ease,
			transform 0.25s cubic-bezier(0.2, 0.7, 0.2, 1);
	}
	.ask-tab::after {
		content: "";
		position: absolute;
		inset: 0;
		background: linear-gradient(105deg, transparent 30%, rgba(255, 255, 255, 0.75) 50%, transparent 70%);
		transform: translateX(-120%);
		pointer-events: none;
	}
	.ask-tab:hover {
		transform: translateY(-1px);
		background: rgba(255, 255, 255, 0.9);
	}
	.ask-tab:hover::after,
	.ask-tab.open::after {
		animation: sweep 0.9s ease forwards;
	}
	.ask-tab.open {
		background: #111;
		color: #f6f5f2;
		border-color: rgba(17, 17, 17, 0.9);
		box-shadow: 0 16px 38px -16px rgba(0, 0, 0, 0.65);
	}
	.ask-tab.sent {
		background: #1f5a3a;
		border-color: rgba(31, 90, 58, 0.9);
	}
	@keyframes sweep {
		to {
			transform: translateX(120%);
		}
	}
	.dot {
		flex: none;
		width: 7px;
		height: 7px;
		border-radius: 50%;
		background: #111;
		transition: background 0.25s ease;
	}
	.ask-tab.open .dot {
		background: #f6f5f2;
		animation: pulse 1.6s ease-in-out infinite;
	}
	@keyframes pulse {
		0%,
		100% {
			opacity: 0.55;
			transform: scale(0.9);
		}
		50% {
			opacity: 1;
			transform: scale(1.25);
		}
	}
	.labels {
		position: relative;
		display: inline-grid;
		overflow: hidden;
	}
	.lbl {
		grid-area: 1 / 1;
		white-space: nowrap;
		transition:
			transform 0.32s cubic-bezier(0.2, 0.7, 0.2, 1),
			opacity 0.24s ease;
	}
	.lbl-ideas {
		opacity: 0;
		transform: translateY(110%);
	}
	.ask-tab.open .lbl-ask {
		opacity: 0;
		transform: translateY(-110%);
	}
	.ask-tab.open .lbl-ideas {
		opacity: 1;
		transform: translateY(0);
	}
	.ask-panel {
		position: absolute;
		left: auto;
		top: auto;
		right: 0;
		margin: 0;
		bottom: calc(100% + 12px);
		width: min(360px, calc(100vw - 32px));
		display: flex;
		flex-direction: column;
		gap: 10px;
		padding: 16px;
		border: 1px solid rgba(255, 255, 255, 0.8);
		border-radius: 20px;
		background: rgba(255, 255, 255, 0.9);
		backdrop-filter: blur(30px) saturate(1.2);
		-webkit-backdrop-filter: blur(30px) saturate(1.2);
		box-shadow: 0 30px 80px -30px rgba(0, 0, 0, 0.5);
		color: #111;
		animation: rise 0.26s cubic-bezier(0.2, 0.7, 0.2, 1);
	}
	@keyframes rise {
		from {
			opacity: 0;
			transform: translateY(10px) scale(0.98);
		}
		to {
			opacity: 1;
			transform: none;
		}
	}
	.ask-panel header {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 10px;
	}
	.eyebrow {
		margin: 0 0 2px;
		font-size: 9px;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: rgba(17, 17, 17, 0.42);
	}
	.ask-panel h2 {
		margin: 0;
		font-family: "Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif;
		font-size: 19px;
		font-weight: 400;
	}
	.close {
		width: 26px;
		height: 26px;
		border: 0;
		border-radius: 8px;
		background: transparent;
		font: inherit;
		font-size: 17px;
		line-height: 1;
		color: rgba(17, 17, 17, 0.5);
		cursor: pointer;
	}
	.close:hover {
		background: rgba(17, 17, 17, 0.06);
		color: #111;
	}
	.lead {
		margin: 0;
		font-size: 12px;
		line-height: 1.5;
		color: rgba(17, 17, 17, 0.58);
	}
	.signin-note {
		margin: 0;
		font-size: 12px;
		color: rgba(17, 17, 17, 0.7);
	}
	.signin-note a {
		color: #111;
		font-weight: 600;
	}
	.ask-panel textarea {
		width: 100%;
		box-sizing: border-box;
		padding: 10px 12px;
		border: 1px solid #d9d7d1;
		border-radius: 12px;
		background: #fff;
		resize: vertical;
		min-height: 96px;
		font: inherit;
		font-size: 14px;
		line-height: 1.5;
		color: #111;
	}
	.ask-panel textarea:focus {
		outline: 2px solid rgba(17, 17, 17, 0.12);
		outline-offset: 1px;
	}
	.foot {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		margin-top: -4px;
	}
	.count {
		font-size: 10px;
		color: rgba(17, 17, 17, 0.4);
	}
	.paste-note {
		font-size: 10.5px;
		color: #7a5a12;
	}
	.note {
		margin: 0;
		font-size: 12px;
		color: #8a1f1f;
	}
	.sent {
		margin: 0;
		font-size: 12px;
		color: #1f5a3a;
	}
	.send {
		padding: 9px 14px;
		border: 0;
		border-radius: 999px;
		background: #111;
		color: #f6f5f2;
		font: inherit;
		font-size: 12.5px;
		cursor: pointer;
	}
	.send:disabled {
		opacity: 0.35;
		cursor: default;
	}
	@media (max-width: 720px) {
		.ask-wrap {
			right: 12px;
			bottom: 72px;
		}
		.ask-tab {
			height: 36px;
			padding: 0 13px;
			font-size: 11px;
		}
		.ask-panel {
			position: fixed;
			right: 12px;
			left: 12px;
			bottom: 120px;
			width: auto;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.ask-tab,
		.lbl,
		.ask-panel {
			transition: none;
			animation: none;
		}
		.ask-tab:hover::after,
		.ask-tab.open::after,
		.ask-tab.open .dot {
			animation: none;
		}
	}
</style>
