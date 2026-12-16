<script lang="ts">
	let { data } = $props();
</script>

<svelte:head>
	<title>{data.title} — artirfs docs</title>
</svelte:head>

<main>
	<header>
		<a class="back" href="/docs">← all docs</a>
		<h1>{data.title}</h1>
		<p class="path">{data.path}</p>
	</header>
	<article class="doc">
		<pre>{data.content}</pre>
	</article>
</main>

<style>
	main {
		max-width: 52rem;
		margin: 1.5rem auto 3rem;
		padding: 0 1rem;
		font-family: ui-sans-serif, system-ui, sans-serif;
		color: #111;
	}
	.back {
		font-size: 0.85rem;
		color: #666;
		text-decoration: none;
	}
	.back:hover {
		text-decoration: underline;
	}
	h1 {
		margin: 0.6rem 0 0.2rem;
		font-size: 1.5rem;
	}
	.path {
		margin: 0 0 1rem;
		font-size: 0.78rem;
		color: #888;
		font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
	}
	.doc {
		border: 1px solid #e2e0da;
		border-radius: 14px;
		background: #fff;
		padding: 1.1rem 1.25rem;
	}
	pre {
		margin: 0;
		white-space: pre-wrap;
		overflow-wrap: anywhere;
		font-family: ui-sans-serif, system-ui, sans-serif;
		font-size: 0.92rem;
		line-height: 1.55;
		color: #222;
	}
</style>
