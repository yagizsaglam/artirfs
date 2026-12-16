<script lang="ts">
	let { data } = $props();
	const labels: Record<string, string> = {
		main: "main documents",
		lessons: "lessons",
		compliance: "lawbook",
		chats: "public chats"
	};
</script>

<svelte:head>
	<title>docs — artirfs</title>
</svelte:head>

<main>
	<h1>read artirfs</h1>
	<p class="lead">Everything public: the whitepaper, logs, rulebook, teacher, witness system, lessons, lawbook and published chats. No login, no hidden copy.</p>
	{#each Object.entries(data.groups) as [group, files] (group)}
		<section>
			<h2>{labels[group] ?? group}</h2>
			<ul>
				{#each files as file (file)}
					<li><a href={`/docs/${file}`}>{file}</a></li>
				{/each}
			</ul>
		</section>
	{/each}
	<p class="note">also live: <a href="/ledger.json">ledger.json</a> · <a href="/anchors.json">anchors.json</a> · <a href="/paper">paper writing surface</a></p>
</main>

<style>
	main {
		max-width: 46rem;
		margin: 2rem auto 3rem;
		padding: 0 1rem;
		font-family: ui-sans-serif, system-ui, sans-serif;
		color: #111;
	}
	h1 {
		margin: 0 0 0.5rem;
		font-size: 1.5rem;
	}
	h2 {
		margin: 1.5rem 0 0.5rem;
		font-size: 0.95rem;
		text-transform: uppercase;
		letter-spacing: 0.08em;
		color: #666;
	}
	.lead {
		line-height: 1.55;
		color: #444;
	}
	ul {
		line-height: 1.7;
		padding-left: 1.1rem;
	}
	a {
		color: #111;
	}
	.note {
		margin-top: 2rem;
		font-size: 0.85rem;
		color: #666;
	}
</style>
