<script lang="ts">
	import { page } from "$app/state";
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<svelte:head>
	<link rel="icon" type="image/png" sizes="32x32" href="/icons/favicon-32.png" />
	<link rel="icon" type="image/png" sizes="192x192" href="/icons/favicon-192.png" />
	<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />
</svelte:head>

{#if page.url.pathname !== "/"}
	<nav>
		<a href="/">artirfs</a>
		<a href="/artifacts">artifacts</a>
		<a href="/vault">vault</a>
	</nav>
{/if}

{@render children()}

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
