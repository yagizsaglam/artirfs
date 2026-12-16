<script lang="ts">
	import { page } from "$app/state";
	import type { LayoutProps } from './$types';
	import AskCreator from "#lib/AskCreator.svelte";
	import Recommended from "#lib/Recommended.svelte";

	let { children }: LayoutProps = $props();
</script>

<svelte:head>
	<link rel="icon" type="image/png" sizes="32x32" href="/icons/favicon-32.png" />
	<link rel="icon" type="image/png" sizes="192x192" href="/icons/favicon-192.png" />
	<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />
</svelte:head>

{#if page.url.pathname !== "/" && page.url.pathname !== "/paper" && page.url.pathname !== "/chat"}
	<nav>
		<a href="/">artirfs</a>
		<a href="/artifacts">artifacts</a>
		<a href="/paper">paper</a>
		<a href="/chat">chat</a>
		<a href="/circle">circle</a>
		<a href="/calculator">calculator</a>
		<a href="/docs">docs</a>
		<a href="/vault">vault</a>
	</nav>
{/if}

{@render children()}

<AskCreator />
<Recommended />

<style>
	nav {
		display: flex;
		gap: 1rem;
		padding: 0.75rem 1.5rem;
		font-family: ui-sans-serif, system-ui, sans-serif;
		font-size: 0.9rem;
		border-bottom: 1px solid #eee;
	}
	nav a {
		color: #111;
		text-decoration: none;
	}
	nav a:hover {
		text-decoration: underline;
	}
</style>
