<script lang="ts">
	import { onMount } from "svelte";
	import {
		MAX_PHOTOS,
		addPhotos,
		clearPhotos,
		listPhotos,
		removePhoto,
		type LocalPhoto
	} from "./local-photos";

	export let open = false;

	let photos: LocalPhoto[] = [];
	let urls: string[] = [];
	let input: HTMLInputElement;
	let busy = false;
	let note = "";
	let confirmReset = false;
	let resetTimer: ReturnType<typeof setTimeout> | undefined;

	async function refresh() {
		try {
			const next = await listPhotos();
			const old = urls;
			urls = next.map((photo) => URL.createObjectURL(photo.blob));
			photos = next;
			if (old.length) {
				setTimeout(() => old.forEach((url) => URL.revokeObjectURL(url)), 2000);
			}
		} catch (err) {
			photos = [];
			urls = [];
			note = err instanceof Error ? err.message : "cannot read local photos";
		}
	}

	async function pick(event: Event) {
		const element = event.currentTarget as HTMLInputElement;
		const files = Array.from(element.files ?? []);
		element.value = "";
		if (!files.length || busy) return;
		busy = true;
		note = "";
		try {
			const result = await addPhotos(files);
			await refresh();
			if (!result.added) note = "no images could be read";
			else if (result.skipped) note = `added ${result.added} · skipped ${result.skipped}`;
		} catch (err) {
			note = err instanceof Error ? err.message : "could not add those photos";
		} finally {
			busy = false;
		}
	}

	async function remove(id: string) {
		if (busy) return;
		busy = true;
		try {
			await removePhoto(id);
			await refresh();
		} catch (err) {
			note = err instanceof Error ? err.message : "could not remove that photo";
		} finally {
			busy = false;
		}
	}

	async function reset() {
		if (busy) return;
		if (!confirmReset) {
			confirmReset = true;
			resetTimer = setTimeout(() => (confirmReset = false), 3000);
			return;
		}
		clearTimeout(resetTimer);
		confirmReset = false;
		busy = true;
		try {
			await clearPhotos();
			await refresh();
			note = "artirfs's photos are back";
		} catch (err) {
			note = err instanceof Error ? err.message : "could not reset the photos";
		} finally {
			busy = false;
		}
	}

	onMount(() => {
		refresh();
		return () => {
			clearTimeout(resetTimer);
			urls.forEach((url) => URL.revokeObjectURL(url));
		};
	});
</script>

<svelte:window
	onkeydown={(e) => {
		if (e.key === "Escape" && open) open = false;
	}}
/>

{#if open}
	<button class="veil" type="button" aria-label="close photos" onclick={() => (open = false)}
	></button>
	<section class="panel" aria-label="your photos">
		<header>
			<div>
				<h2>your photos</h2>
				<p>change the collage and the chat background.</p>
			</div>
			<button class="close" type="button" onclick={() => (open = false)} aria-label="close">×</button>
		</header>

		<div class="grid">
			{#each photos as photo, i (photo.id)}
				<div class="thumb">
					<img src={urls[i]} alt="" />
					<button
						type="button"
						onclick={() => remove(photo.id)}
						disabled={busy}
						aria-label="remove photo">×</button>
				</div>
			{/each}
			<button
				class="add"
				type="button"
				onclick={() => input?.click()}
				disabled={busy || photos.length >= MAX_PHOTOS}
			>
				<span aria-hidden="true">+</span>
				<span>add</span>
			</button>
		</div>

		<input bind:this={input} type="file" accept="image/*" multiple hidden onchange={pick} />

		<p class="privacy">resized, stripped of metadata, kept in this browser. never uploaded.</p>
		{#if note}<p class="note">{note}</p>{/if}

		<div class="actions">
			{#if photos.length}
				<button class="ghost" type="button" onclick={reset} disabled={busy}>
					{confirmReset ? "remove all — sure?" : "use artirfs's photos"}
				</button>
			{/if}
			<span>{photos.length}/{MAX_PHOTOS}</span>
		</div>
	</section>
{/if}

<style>
	.veil {
		position: fixed;
		inset: 0;
		z-index: 2000;
		padding: 0;
		border: 0;
		background: rgba(241, 241, 239, 0.55);
		backdrop-filter: blur(3px);
		-webkit-backdrop-filter: blur(3px);
		cursor: default;
	}
	.panel {
		position: fixed;
		z-index: 2001;
		top: max(18px, env(safe-area-inset-top, 0px));
		left: 50%;
		transform: translateX(-50%);
		width: min(360px, calc(100vw - 32px));
		max-height: calc(100vh - 36px);
		overflow-y: auto;
		padding: 16px;
		border: 1px solid #111;
		border-radius: 14px;
		background: #f1f1ef;
		color: #111;
		font-family: "Helvetica Neue", Helvetica, Arial, sans-serif;
		box-shadow: 0 28px 60px -24px rgba(0, 0, 0, 0.35);
	}
	header {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 12px;
		margin-bottom: 12px;
	}
	h2 {
		margin: 0;
		font-size: 15px;
		font-weight: 600;
	}
	header p {
		margin: 3px 0 0;
		font-size: 11.5px;
		line-height: 1.35;
		opacity: 0.6;
	}
	.close {
		width: 26px;
		height: 26px;
		flex: none;
		padding: 0;
		border: 0;
		border-radius: 50%;
		background: transparent;
		font: inherit;
		font-size: 18px;
		line-height: 1;
		color: #111;
		cursor: pointer;
	}
	.close:hover {
		background: rgba(17, 17, 17, 0.07);
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 8px;
	}
	.thumb {
		position: relative;
		aspect-ratio: 4 / 5;
		overflow: hidden;
		border-radius: 7px;
		background: #e3e0d8;
	}
	.thumb img {
		display: block;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	.thumb button {
		position: absolute;
		top: 4px;
		right: 4px;
		width: 20px;
		height: 20px;
		padding: 0;
		border: 0;
		border-radius: 50%;
		background: rgba(17, 17, 17, 0.72);
		color: #f1f1ef;
		font: inherit;
		font-size: 13px;
		line-height: 1;
		cursor: pointer;
	}
	.thumb button:hover {
		background: #8a1f1f;
	}
	.add {
		display: grid;
		place-items: center;
		align-content: center;
		gap: 2px;
		aspect-ratio: 4 / 5;
		padding: 0;
		border: 1px dashed rgba(17, 17, 17, 0.35);
		border-radius: 7px;
		background: transparent;
		font: inherit;
		font-size: 10.5px;
		color: rgba(17, 17, 17, 0.6);
		cursor: pointer;
	}
	.add span:first-child {
		font-size: 18px;
		line-height: 1;
	}
	.add:hover {
		border-color: #111;
		color: #111;
	}
	.add:disabled {
		opacity: 0.35;
		cursor: default;
	}
	.privacy {
		margin: 12px 0 0;
		font-size: 10.5px;
		letter-spacing: 0.02em;
		color: rgba(17, 17, 17, 0.5);
	}
	.note {
		margin: 8px 0 0;
		font-size: 11px;
		color: #8a1f1f;
	}
	.actions {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		margin-top: 12px;
		font-size: 10.5px;
		color: rgba(17, 17, 17, 0.45);
	}
	.ghost {
		padding: 0;
		border: 0;
		background: transparent;
		font: inherit;
		font-size: 11.5px;
		color: rgba(17, 17, 17, 0.65);
		text-decoration: underline;
		text-underline-offset: 3px;
		cursor: pointer;
	}
	.ghost:hover {
		color: #111;
	}

	@media (max-width: 420px) {
		.grid {
			grid-template-columns: repeat(3, minmax(0, 1fr));
		}
	}
</style>
