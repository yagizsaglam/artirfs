<script lang="ts">
	import { onMount } from "svelte";
	import { page } from "$app/state";
	import { MANIFESTO_HTML } from "#lib/manifesto";

	const KEY = "artirfs.paper.v1";
	const SIZE_KEY = "artirfs.paper.size";

	let editor: HTMLDivElement | undefined;
	let words = 0;
	let saved = "saved";
	let savedLabel = "saved";
	let dirty = false;
	let fontSize = 11.5;
	let saveTimer: ReturnType<typeof setTimeout>;

	$: savedLabel =
		saved === "saved"
			? page.url.searchParams.has("app")
				? "saved on this Mac"
				: "saved in this browser"
			: saved;

	function countWords() {
		const text = editor?.innerText?.trim() ?? "";
		words = text ? text.split(/\s+/).length : 0;
	}

	function save() {
		if (!editor) return;
		clearTimeout(saveTimer);
		try {
			localStorage.setItem(KEY, editor.innerHTML);
			saved = "saved";
			dirty = false;
		} catch {
			saved = "not saved";
		}
	}

	function scheduleSave() {
		dirty = true;
		saved = "saving…";
		clearTimeout(saveTimer);
		saveTimer = setTimeout(save, 500);
	}

	function onInput() {
		countWords();
		scheduleSave();
	}

	function format(cmd: "bold" | "italic" | "underline") {
		editor?.focus();
		document.execCommand(cmd);
		onInput();
	}

	function setSize(delta: number) {
		const next = Math.min(18, Math.max(9, Math.round((fontSize + delta) * 2) / 2));
		if (next === fontSize) return;
		fontSize = next;
		try {
			localStorage.setItem(SIZE_KEY, String(fontSize));
		} catch {
			/* ignore */
		}
	}

	function onPaste(e: ClipboardEvent) {
		e.preventDefault();
		const text = e.clipboardData?.getData("text/plain") ?? "";
		const lines = text.split(/\r?\n/);
		lines.forEach((line, i) => {
			if (i > 0) document.execCommand("insertLineBreak");
			if (line) document.execCommand("insertText", false, line);
		});
	}

	function focusPage(e: MouseEvent) {
		if (e.target === e.currentTarget) editor?.focus();
	}

	function printPage() {
		save();
		window.print();
	}

	onMount(() => {
		let stored: string | null = null;
		try {
			stored = localStorage.getItem(KEY);
			const storedSize = Number(localStorage.getItem(SIZE_KEY));
			if (Number.isFinite(storedSize) && storedSize >= 9 && storedSize <= 18) {
				fontSize = storedSize;
			}
		} catch {
			stored = null;
		}
		if (editor) editor.innerHTML = stored ?? MANIFESTO_HTML;
		countWords();

		const onKey = (e: KeyboardEvent) => {
			if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
				e.preventDefault();
				save();
			}
		};
		const onLeave = () => {
			if (dirty) save();
		};
		addEventListener("keydown", onKey);
		addEventListener("beforeunload", onLeave);
		return () => {
			removeEventListener("keydown", onKey);
			removeEventListener("beforeunload", onLeave);
			clearTimeout(saveTimer);
		};
	});
</script>

<svelte:head>
	<title>paper — artirfs</title>
</svelte:head>

<header class="chrome" class:app={page.url.searchParams.has("app")} class:tabbed={page.url.searchParams.has("tabbed")}>
	<div class="brand">
		<a href="/">artirfs</a>
		<span class="slash">/</span>
		<span class="label">paper</span>
	</div>
	<div class="tools">
		<button type="button" title="bold" aria-label="bold" onclick={() => format("bold")}><b>B</b></button>
		<button type="button" title="italic" aria-label="italic" onclick={() => format("italic")}><i>I</i></button>
		<button type="button" title="underline" aria-label="underline" onclick={() => format("underline")}><u>U</u></button>
		<span class="divider"></span>
		<button type="button" title="smaller text" aria-label="smaller text" onclick={() => setSize(-0.5)}>A−</button>
		<span class="size">{fontSize}pt</span>
		<button type="button" title="larger text" aria-label="larger text" onclick={() => setSize(0.5)}>A+</button>
	</div>
	<div class="meta">
		<span>{words} {words === 1 ? "word" : "words"}</span>
		<span class="dot">·</span>
		<span>{savedLabel}</span>
		<button type="button" class="save" onclick={save}>save</button>
		<button type="button" onclick={printPage}>print</button>
	</div>
</header>

<div class="workspace">
	<div class="sheet" role="presentation" onclick={focusPage}>
		<div
			class="editor"
			style="font-size: {fontSize}pt"
			bind:this={editor}
			contenteditable="true"
			role="textbox"
			aria-multiline="true"
			aria-label="paper"
			spellcheck="true"
			oninput={onInput}
			onpaste={onPaste}
		></div>
	</div>
</div>

<style>
	:global(html),
	:global(body) {
		background: #f1f1ef;
	}

	.chrome {
		position: fixed;
		inset: 0 0 auto 0;
		z-index: 10;
		height: 48px;
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 0 20px;
		font-family: "Helvetica Neue", Helvetica, Arial, sans-serif;
		font-size: 13px;
		color: #111;
		background: rgba(241, 241, 239, 0.82);
		backdrop-filter: blur(10px);
		-webkit-backdrop-filter: blur(10px);
		border-bottom: 1px solid rgba(0, 0, 0, 0.06);
	}
	.brand {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.brand a {
		color: #111;
		text-decoration: none;
		font-weight: 600;
	}
	.brand a:hover {
		text-decoration: underline;
		text-underline-offset: 3px;
	}
	.slash {
		color: rgba(17, 17, 17, 0.35);
	}
	.label {
		color: rgba(17, 17, 17, 0.65);
	}
	.meta {
		display: flex;
		align-items: center;
		gap: 8px;
		color: rgba(17, 17, 17, 0.55);
		font-size: 12px;
	}
	.dot {
		color: rgba(17, 17, 17, 0.3);
	}
	.meta button {
		margin-left: 6px;
		padding: 5px 12px;
		border: 1px solid rgba(17, 17, 17, 0.18);
		border-radius: 999px;
		background: transparent;
		font: inherit;
		font-size: 12px;
		color: #111;
		cursor: pointer;
	}
	.meta button:hover {
		background: #111;
		color: #f1f1ef;
	}
	.meta button.save {
		border-color: #111;
		background: #111;
		color: #f1f1ef;
	}
	.meta button.save:hover {
		opacity: 0.82;
	}

	.tools {
		display: flex;
		align-items: center;
		gap: 2px;
		padding: 3px 6px;
		border: 1px solid rgba(17, 17, 17, 0.12);
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.5);
	}
	.tools button {
		width: 28px;
		height: 26px;
		display: grid;
		place-items: center;
		padding: 0;
		border: 0;
		border-radius: 7px;
		background: transparent;
		font: inherit;
		font-size: 12.5px;
		color: #111;
		cursor: pointer;
	}
	.tools button:hover {
		background: rgba(17, 17, 17, 0.08);
	}
	.divider {
		width: 1px;
		height: 14px;
		margin: 0 4px;
		background: rgba(17, 17, 17, 0.14);
	}
	.size {
		min-width: 34px;
		padding: 0 2px;
		text-align: center;
		font-size: 11px;
		font-variant-numeric: tabular-nums;
		color: rgba(17, 17, 17, 0.55);
	}

	.chrome.app {
		top: 28px;
		height: 44px;
	}
	.chrome.app.tabbed {
		top: 0;
	}
	.chrome.app .brand a {
		pointer-events: none;
	}

	.workspace {
		min-height: 100vh;
		padding: 84px 24px 96px;
		display: flex;
		justify-content: center;
		align-items: flex-start;
		overflow-x: auto;
	}

	.sheet {
		width: 210mm;
		min-height: 297mm;
		box-sizing: border-box;
		padding: 25mm 22mm;
		background: #fffefb;
		border: 1px solid rgba(0, 0, 0, 0.08);
		box-shadow:
			0 1px 2px rgba(0, 0, 0, 0.06),
			0 18px 48px -20px rgba(0, 0, 0, 0.28);
		cursor: text;
	}

	.editor {
		outline: none;
		min-height: calc(297mm - 50mm);
		font-family: "Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif;
		font-size: 11.5pt;
		line-height: 1.55;
		color: #111;
		overflow-wrap: break-word;
	}
	.editor:empty::before {
		content: "write something honest.";
		color: rgba(17, 17, 17, 0.25);
	}
	.editor :global(h1) {
		margin: 0 0 5mm;
		font-size: 2.1em;
		line-height: 1.15;
		font-weight: 500;
		letter-spacing: -0.01em;
	}
	.editor :global(.subtitle) {
		margin: 0 0 13mm;
		font-family: "Helvetica Neue", Helvetica, Arial, sans-serif;
		font-size: 0.83em;
		letter-spacing: 0.05em;
		text-transform: uppercase;
		color: rgba(17, 17, 17, 0.55);
	}
	.editor :global(h2) {
		margin: 8mm 0 2mm;
		font-size: 1.13em;
		line-height: 1.3;
		font-weight: 600;
	}
	.editor :global(p) {
		margin: 0 0 3.4mm;
	}
	.editor :global(.signature) {
		margin-top: 12mm;
		font-style: italic;
	}
	.editor :global(br) {
		line-height: 1.55;
	}

	@media (max-width: 760px) {
		.tools {
			display: none;
		}
	}

	@media (max-width: 900px) {
		.workspace {
			justify-content: flex-start;
			padding: 72px 16px 64px;
		}
		.chrome {
			height: 44px;
			padding: 0 14px;
		}
	}

	@media print {
		:global(html),
		:global(body) {
			background: #fff;
		}
		.chrome {
			display: none;
		}
		.workspace {
			display: block;
			min-height: 0;
			padding: 0;
			overflow: visible;
		}
		.sheet {
			width: auto;
			min-height: 0;
			padding: 0;
			border: 0;
			box-shadow: none;
			background: #fff;
		}
		.editor {
			min-height: 0;
		}
		.editor :global(h2) {
			break-after: avoid;
		}
		@page {
			size: A4;
			margin: 25mm 22mm;
		}
	}
</style>
