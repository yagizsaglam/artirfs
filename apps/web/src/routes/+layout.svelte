<script lang="ts">
	import { page } from "$app/state";
	import favicon from '#lib/assets/favicon.svg';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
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
