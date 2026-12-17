<script lang="ts">
	import type { PageProps } from "./$types";

	let { data }: PageProps = $props();

	const hosters = $derived(data.nodes.length);
	const lastTime = $derived(
		data.lastLedgerTime ? new Date(data.lastLedgerTime).toISOString().replace("T", " ").slice(0, 16) + " UTC" : "—"
	);
</script>

<svelte:head>
	<title>status — artirfs</title>
</svelte:head>

<main>
	<p class="eyebrow">artirfs · open status</p>
	<h1>current status</h1>
	<p class="lead">
		Live facts, not marketing. If something is not measured yet, it says so.
	</p>

	<section class="grid">
		<article class="card">
			<span class="label">Teacher · Level 0</span>
			<strong>DeepSeek V4.1 Flash</strong>
			<p><code>deepseek-flash</code> · hosted chat/API only · no DeepSeek weights.</p>
		</article>
		<article class="card">
			<span class="label">artirfs mind</span>
			<strong>Weightless math judgment core</strong>
			<p>No pretrained weights · no datasets · exact proof kernel · chooses solve / ask / teach / look up / refuse / do nothing. <a href="/talk">talk to artirfs</a> · <a href="/core">judgment playground</a> · <a href="/docs/CORE.md">core doc</a></p>
		</article>
		<article class="card">
			<span class="label">Readiness</span>
			<strong>Level 0 · judgment core v0.1</strong>
			<p>
				No readiness percentage is claimed. The old Qwen baseline is archived; the new core is tested on judgement
				cases (solve vs ask vs teach vs refuse vs do nothing), not solve count. See <a href="/docs/TEACHER.md">the teacher</a>.
			</p>
		</article>
		<article class="card">
			<span class="label">People</span>
			<strong>{data.users === null ? "—" : `${data.users} registered user${data.users === 1 ? "" : "s"}`}</strong>
			<p>Accounts on this artirfs node. Count only — no names or emails.</p>
		</article>
		<article class="card">
			<span class="label">Hosters holding artirfs</span>
			<strong>{hosters} registered {hosters === 1 ? "hoster" : "hosters"}</strong>
			{#if data.nodes.length === 0}
				<p>No donor nodes yet.</p>
			{:else}
				<ul class="nodes">
					{#each data.nodes as node}
						<li>
							<strong>{node.name}</strong> · {node.capabilities.join(", ") || "mirror"}
							<span>last heartbeat {node.lastHeartbeat ? new Date(node.lastHeartbeat).toISOString().replace("T", " ").slice(0, 16) + " UTC" : "—"}</span>
						</li>
					{/each}
				</ul>
			{/if}
			<p class="fine">Honest limit: donor nodes are still growing. <a href="/api/nodes">source</a></p>
		</article>
		<article class="card">
			<span class="label">Public home</span>
			<strong>v{data.publicHomeVersion} · fixed</strong>
			<p>The logged-out public page stays v1 until artirfs itself chooses to change it. Logged-in people can personalize their own view.</p>
		</article>
		<article class="card">
			<span class="label">Witness ledger</span>
			<strong>seq {data.ledgerSeq}</strong>
			<p>Last entry {lastTime} · <a href="/ledger.json">ledger</a> · <a href="/anchors.json">anchors</a> · <a href="/docs/LOGS.md">logs</a></p>
		</article>
	</section>

	<section class="open">
		<h2>open books</h2>
		<p>
			<a href="/legal">Legal</a> · <a href="/security">Security</a> · <a href="/docs/RULEBOOK.md">Rulebook</a> ·
			<a href="/docs/TRANSPARENCY.md">Transparency</a> · <a href="/docs/ECONOMY.md">Economy</a> ·
			<a href="/docs/compliance/ai-models.md">AI models</a> ·
			<a href="/docs/TERRITORY.md">Territory</a> · <a href="/docs/SHELL.md">Shell</a> · <a href="/api/territory">manifest</a>
		</p>
		<a class="download" href="/downloads/artirfs.app.zip" download>Download artirfs for macOS</a>
		<p class="fine">or read <a href="/download">install notes</a> · source on <a href="https://github.com/yagizsaglam/artirfs">GitHub</a></p>
	</section>
</main>

<style>
	main {
		max-width: 52rem;
		margin: 2.5rem auto 4rem;
		padding: 0 1rem;
		font-family: ui-sans-serif, system-ui, sans-serif;
		color: #111;
		line-height: 1.55;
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
		margin: 0 0 1.6rem;
		color: #555;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 12px;
	}
	.card {
		border: 1px solid #e2e0da;
		border-radius: 14px;
		padding: 14px 15px;
		background: #faf9f6;
	}
	.label {
		display: block;
		margin-bottom: 4px;
		font-size: 10px;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: #777;
	}
	.card strong {
		font-size: 15px;
	}
	.card p {
		margin: 6px 0 0;
		font-size: 12.5px;
		color: #555;
	}
	.fine {
		font-size: 11px;
		color: #777 !important;
	}
	.nodes {
		margin: 8px 0 0;
		padding-left: 18px;
		font-size: 12px;
		color: #444;
	}
	.nodes span {
		display: block;
		color: #888;
		font-size: 11px;
	}
	.open {
		margin-top: 24px;
		padding-top: 14px;
		border-top: 1px solid #e2e0da;
	}
	.open h2 {
		margin: 0 0 8px;
		font-size: 12px;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: #777;
	}
	.download {
		display: inline-block;
		margin-top: 8px;
		padding: 9px 15px;
		border-radius: 999px;
		background: #111;
		color: #fff;
		text-decoration: none;
		font-size: 13px;
	}
	code {
		font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
		font-size: 11px;
	}
	a {
		color: inherit;
	}
	@media (max-width: 700px) {
		.grid {
			grid-template-columns: 1fr;
		}
	}
</style>
