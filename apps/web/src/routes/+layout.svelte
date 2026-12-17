<script lang="ts">
	import { untrack } from "svelte";
	import { page } from "$app/state";
	import type { LayoutProps } from './$types';
	import AskCreator from "#lib/AskCreator.svelte";
	import Recommended from "#lib/Recommended.svelte";
	import DesignDock from "#lib/DesignDock.svelte";
	import { installCopyOverrides } from "#lib/design-copy";
	import { defaultUserDesign, generateDesignCss, normalizeUserDesign, type UserDesign } from "#lib/design";

	let { children, data }: LayoutProps = $props();

	let design = $state<UserDesign>(
		untrack(() => (data.artirfsUser ? normalizeUserDesign(data.userDesign ?? defaultUserDesign()) : defaultUserDesign()))
	);
	let lastUserId: string | null = untrack(() => data.artirfsUser?.id ?? null);

	$effect(() => {
		const userId = data.artirfsUser?.id ?? null;
		if (userId === lastUserId) return;
		lastUserId = userId;
		design = data.artirfsUser ? normalizeUserDesign(data.userDesign ?? defaultUserDesign()) : defaultUserDesign();
	});

	const designCss = $derived(data.artirfsUser ? generateDesignCss(design) : "");
	const designStyleTag = $derived(designCss ? `<style id="artirfs-user-design-css">${designCss}</style>` : "");

	$effect(() => {
		if (typeof document === "undefined") return;
		if (!data.artirfsUser) return;
		const copy = { ...design.copy };
		return installCopyOverrides(() => copy);
	});
</script>

<svelte:head>
	<link rel="icon" type="image/png" sizes="32x32" href="/icons/favicon-32.png" />
	<link rel="icon" type="image/png" sizes="192x192" href="/icons/favicon-192.png" />
	<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />
	{#if designStyleTag}{@html designStyleTag}{/if}
</svelte:head>

<div class="artirfs-shell" data-artirfs-user={data.artirfsUser ? data.artirfsUser.id : undefined} data-artirfs-theme={data.artirfsUser ? design.theme : undefined} data-public-home-version={data.publicHome?.version ?? 1}>
	{#if page.url.pathname !== "/" && page.url.pathname !== "/paper" && page.url.pathname !== "/chat"}
		<nav data-artirfs-id="nav">
			<a href="/">artirfs</a>
			<a href="/artifacts">artifacts</a>
			<a href="/paper">paper</a>
			<a href="/chat">chat</a>
			<a href="/circle">circle</a>
			<a href="/calculator">calculator</a>
			<a href="/core">core</a>
			<a href="/talk">talk</a>
			<a href="/docs">docs</a>
			<a href="/vault">vault</a>
		</nav>
	{/if}

	{@render children()}

	{#if page.url.pathname !== "/"}
		<AskCreator />
	{/if}
	<Recommended />
</div>

{#if data.artirfsUser}
	<DesignDock user={data.artirfsUser} {design} onchange={(next) => (design = next)} />
{/if}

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
