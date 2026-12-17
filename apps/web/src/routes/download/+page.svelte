<svelte:head>
	<title>download artirfs</title>
</svelte:head>

<main>
	<h1>download artirfs</h1>
	<p class="lead">One app. chat, paper and the artirfs home open as tabs inside it — no separate artirfs chat or artirfs paper apps.</p>
	<a class="download" href="/downloads/artirfs.app.zip" download>download artirfs for macOS</a>
	<p class="note">
		Unzip and move <code>artirfs.app</code> to Applications. The app is open source and shared as-is; macOS may ask you to
		right-click → Open the first time because it is not notarized by Apple.
	</p>
	<p class="note">
		Inside <code>artirfs.app</code>: <strong>chat</strong> (the teacher with your own DeepSeek API key), <strong>paper</strong>,
		and <strong>artirfs</strong> home. It is one desktop app; the separate <code>chat</code> and <code>paper</code> presets exist
		only for development, not as downloads.
	</p>
	<section class="local">
		<h2>optional local voice model</h2>
		<p class="note">
			The weightless core is the governing mind. If you want broader local language knowledge, you can run an
			open-weight model on your own machine as an optional voice/tool (R58) — never the mind, never
			human-approved teaching. No weights are bundled here or on the server.
		</p>
		<pre><code>ollama pull qwen3:14b
node tools/local-model/chat.mjs --model qwen3:14b</code></pre>
		<p class="note">
			Smaller machines: <code>qwen3:4b</code> / <code>qwen3:1.7b</code>. Loopback-only by default; no telemetry;
			no auto-training. Read <a href="/docs/LOCAL-MODEL.md">docs/LOCAL-MODEL.md</a>.
		</p>
	</section>
	<p class="note">source: <a href="https://github.com/yagizsaglam/artirfs">github.com/yagizsaglam/artirfs</a></p>
</main>

<style>
	main {
		max-width: 38rem;
		margin: 4rem auto;
		padding: 0 1rem;
		font-family: ui-sans-serif, system-ui, sans-serif;
		color: #111;
	}
	h1 {
		margin: 0 0 0.5rem;
		font-size: 1.5rem;
	}
	.lead {
		line-height: 1.55;
		margin: 0 0 1.25rem;
	}
	.download {
		display: inline-block;
		padding: 0.7rem 1.1rem;
		border-radius: 999px;
		background: #111;
		color: #f6f5f2;
		text-decoration: none;
		font-size: 0.95rem;
	}
	.note {
		margin: 1rem 0 0;
		font-size: 0.85rem;
		line-height: 1.55;
		color: #666;
	}
	code {
		font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
		font-size: 0.8rem;
	}
	a {
		color: inherit;
	}
	.local {
		margin-top: 2rem;
		padding-top: 1.25rem;
		border-top: 1px solid #e2e0da;
	}
	h2 {
		margin: 0 0 0.5rem;
		font-size: 1rem;
	}
	pre {
		margin: 0.9rem 0 0;
		padding: 0.75rem 0.9rem;
		border-radius: 10px;
		background: #111;
		color: #f6f5f2;
		overflow-x: auto;
	}
	pre code {
		color: inherit;
	}
</style>
