<script lang="ts">
	import { onMount } from "svelte";
	import { client } from "#lib/client";
	import type { SessionUser } from "#lib/client";
	import { WORDMARK_PATH } from "#lib/wordmark";
	import {
		boxOf,
		dims,
		frameFor,
		isTall,
		itemsFor,
		markWidth,
		photoOrder,
		randomizePhotos,
		srcOf,
		walkOrder,
		type Item,
		type PoolPhoto
	} from "#lib/collage";
	import { PHOTO_POOL } from "#lib/photo-pool";
	import PhotosPanel from "#lib/PhotosPanel.svelte";
	import { PHOTOS_CHANGED, PHOTOS_PING_KEY, listPhotos } from "#lib/local-photos";

	let user: SessionUser | null = null;
	let ideaText = "";
	let talkMessage = "";
	let talkLink = false;
	let sending = false;
	let stage: HTMLElement;
	let markEl: HTMLElement;
	let talkEl: HTMLElement;
	let noteEl: HTMLElement;
	let showPhotos = false;

	let items: Item[] = [];
	let fmt = false;
	let photoSpan = 0.85;
	let localPics: { id: string; url: string; w: number; h: number }[] = [];
	const els = new Map<number, HTMLElement>();
	let front = 1_000_000;
	const reduced = typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

	const PHOTO_STEP = 0.08;

	function viewport() {
		const w = stage?.clientWidth || window.innerWidth;
		const h = stage?.clientHeight || window.innerHeight;
		return { w, h };
	}

	function poolFor(items: Item[]): PoolPhoto[] {
		const slots = items.filter((it) => !it.d).length;
		if (!localPics.length) return PHOTO_POOL;
		const source: PoolPhoto[] = localPics.map((pic) => ({
			n: 0,
			w: pic.w,
			h: pic.h,
			src: pic.url
		}));
		const out: PoolPhoto[] = [];
		while (out.length < slots) out.push(...source);
		return out;
	}

	async function reloadLocalPics(): Promise<{ id: string; url: string; w: number; h: number }[]> {
		const old = localPics;
		try {
			const photos = await listPhotos();
			localPics = photos.map((photo) => ({
				id: photo.id,
				url: URL.createObjectURL(photo.blob),
				w: photo.w,
				h: photo.h
			}));
		} catch {
			localPics = [];
		}
		return old;
	}

	function onPhotosChanged() {
		void reloadLocalPics().then((old) => {
			refreshItems();
			if (old.length) setTimeout(() => old.forEach((pic) => URL.revokeObjectURL(pic.url)), 2000);
		});
	}

	function onStorage(event: StorageEvent) {
		if (event.key === PHOTOS_PING_KEY) onPhotosChanged();
	}

	function refreshItems() {
		fmt = isTall();
		const base = itemsFor(fmt);
		items = randomizePhotos(base, poolFor(base));
		render(false);
	}

	function place(i: number) {
		const it = items[i];
		const el = els.get(i);
		if (!el) return;
		const tall = isTall();
		const { w, h } = viewport();
		const d = dims(tall, w, h);
		const b = boxOf(it, d.f);
		Object.assign(el.style, {
			left: (d.ox + d.k * b.l).toFixed(2) + "px",
			top: (d.oy + d.k * b.t).toFixed(2) + "px",
			width: (d.k * b.w).toFixed(2) + "px",
			height: (d.k * b.h).toFixed(2) + "px",
			zIndex: String(Math.round(it.z) + (it.d ? 0 : 100_000))
		});
		const img = el.querySelector("img");
		if (img) {
			Object.assign(img.style, {
				left: (d.k * (b.il - b.l)).toFixed(2) + "px",
				top: (d.k * (b.it - b.t)).toFixed(2) + "px",
				width: (d.k * b.FW).toFixed(2) + "px",
				height: (d.k * b.FH).toFixed(2) + "px"
			});
		}
	}

	function sizeMark() {
		const tall = isTall();
		const { w, h } = viewport();
		const d = dims(tall, w, h);
		const mw = d.k * markWidth(tall);
		const mh = (mw * 750) / 1906;
		markEl.style.width = mw.toFixed(2) + "px";
		markEl.style.left = (w / 2).toFixed(2) + "px";
		markEl.style.top = (h / 2).toFixed(2) + "px";
		talkEl.style.left = "50%";
		talkEl.style.top = (h / 2 + mh / 2 + 36).toFixed(2) + "px";
		if (noteEl) noteEl.style.top = (h / 2 + mh / 2 + 36 + 52).toFixed(2) + "px";
	}

	function render(animate: boolean) {
		stage.innerHTML = "";
		els.clear();
		const byAngle = photoOrder(items);
		const seq = walkOrder(byAngle);
		const dAll = items.map((_, i) => i).filter((i) => items[i].d);
		const fw = frameFor(isTall());
		const cxm = fw.W / 2;
		const cym = fw.H / 2;
		const dSorted = [...dAll].sort(
			(a, b) =>
				Math.atan2(items[a].cy * fw.H - cym, items[a].cx * fw.W - cxm) -
				Math.atan2(items[b].cy * fw.H - cym, items[b].cx * fw.W - cxm)
		);
		const dSeq = walkOrder(dSorted);
		photoSpan = Math.max(0, byAngle.length - 1) * PHOTO_STEP + 0.85;

		items.forEach((it, i) => {
			const el = document.createElement("div");
			el.className = it.d ? "it dr" : "it";
			el.dataset.i = String(i);
			el.style.setProperty(
				"--d",
				(it.d ? dSeq.indexOf(i) * 0.07 : seq.indexOf(i) * PHOTO_STEP).toFixed(3) + "s"
			);
			const clip = document.createElement("div");
			clip.className = "clip";
			const img = new Image();
			img.alt = "";
			img.decoding = "async";
			img.draggable = false;
			img.src = srcOf(it);
			clip.appendChild(img);
			el.appendChild(clip);
			stage.appendChild(el);
			els.set(i, el);
			place(i);
			if (!it.d) {
				el.addEventListener("pointerenter", (e) => {
					if (e.pointerType !== "mouse") return;
					el.style.zIndex = String(++front);
					el.classList.add("hot");
				});
				el.addEventListener("pointerleave", () => el.classList.remove("hot"));
			}
		});
		sizeMark();
		if (!animate) {
			els.forEach((el) => {
				el.style.animation = "none";
				el.style.opacity = "1";
			});
		}
	}

	function start() {
		render(true);
		const t0 = performance.now();
		const after = (ms: number, fn: () => void) =>
			setTimeout(fn, Math.max(0, ms - (performance.now() - t0)));
		const ready = (sel: string): Promise<unknown> =>
			Promise.all(
				[...stage.querySelectorAll(sel)].map((im) =>
					im instanceof HTMLImageElement && im.decode
						? im.decode().catch(() => {})
						: Promise.resolve()
				)
			);
		const cap = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
		let phAt = 0;
		Promise.race([ready(".it:not(.dr) img"), cap(9000)]).then(() =>
			after(550, () => {
				document.body.classList.add("ready", "ph-on");
				phAt = performance.now();
				Promise.race([ready(".it.dr img"), cap(6000)]).then(() => {
					const wait = Math.max(0, photoSpan * 1000 - 250 - (performance.now() - phAt));
					setTimeout(() => document.body.classList.add("dr-on"), wait);
				});
			})
		);
	}

	let rz: ReturnType<typeof setTimeout>;
	function onResize() {
		clearTimeout(rz);
		rz = setTimeout(() => {
			const tall = isTall();
			if (tall !== fmt) {
				fmt = tall;
				const base = itemsFor(tall);
				items = randomizePhotos(base, poolFor(base));
				render(false);
				return;
			}
			items.forEach((_, i) => place(i));
			sizeMark();
		}, 120);
	}

	async function submitIdea(e: SubmitEvent) {
		e.preventDefault();
		const text = ideaText.trim();
		if (!text || sending) return;
		ideaText = "";
		if (!user) {
			talkMessage = "artirfs is at level 0 and starts talking at level 1.";
			talkLink = true;
			return;
		}
		sending = true;
		try {
			const res = await fetch("/api/ideas", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ message: text })
			});
			talkMessage = res.ok
				? "artirfs is at level 0 and starts talking at level 1. Your message is saved as an idea."
				: "could not save the idea — please try again";
			talkLink = false;
		} catch {
			talkMessage = "could not save the idea — please try again";
			talkLink = false;
		}
		sending = false;
	}

	onMount(() => {
		let dead = false;
		(async () => {
			await reloadLocalPics();
			if (dead) return;
			fmt = isTall();
			const base = itemsFor(fmt);
			items = randomizePhotos(base, poolFor(base));
			if (reduced) {
				render(false);
				markEl.classList.add("noanim");
			} else {
				start();
			}
		})();
		addEventListener("resize", onResize);
		addEventListener(PHOTOS_CHANGED, onPhotosChanged);
		addEventListener("storage", onStorage);
		client
			.getSession()
			.then(({ data }) => {
				user = data?.user ?? null;
			})
			.catch(() => {
				user = null;
			});
		return () => {
			dead = true;
			removeEventListener("resize", onResize);
			removeEventListener(PHOTOS_CHANGED, onPhotosChanged);
			removeEventListener("storage", onStorage);
			localPics.forEach((pic) => URL.revokeObjectURL(pic.url));
		};
	});
</script>

<svelte:head>
	<style>
		:root {
			--paper: #f1f1ef;
			--ink: #111111;
		}
		html,
		body {
			background: var(--paper);
			height: 100%;
			overflow: hidden;
		}
		#stage {
			position: fixed;
			inset: 0;
			z-index: 1;
			overflow: hidden;
		}
		.it {
			position: absolute;
			pointer-events: none;
			user-select: none;
			-webkit-user-select: none;
			opacity: 0;
		}
		@media (hover: hover) and (pointer: fine) {
			.it {
				pointer-events: auto;
				cursor: default;
			}
		}
		.it .clip {
			transition:
				transform 0.55s cubic-bezier(0.2, 0.7, 0.2, 1),
				box-shadow 0.55s cubic-bezier(0.2, 0.7, 0.2, 1);
			transform-origin: 50% 50%;
			position: absolute;
			inset: 0;
			overflow: hidden;
		}
		.it.hot .clip {
			transform: scale(1.1);
			box-shadow: 0 26px 48px -26px rgba(0, 0, 0, 0.5);
		}
		.it.dr .clip {
			background: none;
			box-shadow: none !important;
		}
		.it.dr {
			pointer-events: none !important;
		}
		.it img {
			position: absolute;
			display: block;
			max-width: none;
			-webkit-user-drag: none;
		}
		.ph-on .it:not(.dr) {
			animation: develop 0.85s cubic-bezier(0.3, 0.6, 0.2, 1) forwards;
			animation-delay: var(--d, 0s);
		}
		.dr-on .it.dr {
			animation: ink 0.7s ease forwards;
			animation-delay: var(--d, 0s);
		}
		@keyframes ink {
			from {
				opacity: 0;
			}
			to {
				opacity: 1;
			}
		}
		@keyframes develop {
			0% {
				opacity: 0;
				filter: brightness(1.9) contrast(0.45) saturate(0) blur(5px);
				transform: translateY(6px);
			}
			35% {
				opacity: 1;
			}
			100% {
				opacity: 1;
				filter: none;
				transform: none;
			}
		}
		#mark {
			position: fixed;
			z-index: 950;
			left: 50%;
			top: 50%;
			width: 200px;
			aspect-ratio: 1906 / 750;
			transform: translate(-50%, -50%);
			pointer-events: none;
			opacity: 0;
			animation: write 0.75s cubic-bezier(0.3, 0.6, 0.2, 1) 0.1s forwards;
		}
		#mark.noanim {
			opacity: 1;
			animation: none;
		}
		@keyframes write {
			0% {
				opacity: 0;
				filter: blur(7px);
			}
			40% {
				opacity: 0.8;
			}
			100% {
				opacity: 1;
				filter: none;
			}
		}
		#mark svg {
			display: block;
			width: 100%;
			height: 100%;
			fill: var(--ink);
		}
		.signin {
			position: fixed;
			z-index: 1000;
			top: calc(env(safe-area-inset-top, 0px) + 18px);
			right: max(16px, 3vw);
			font-family: "Helvetica Neue", Helvetica, Arial, sans-serif;
			font-size: 14px;
			color: var(--ink);
			text-decoration: none;
			opacity: 0.75;
		}
		.signin:hover {
			opacity: 1;
			text-decoration: underline;
			text-underline-offset: 3px;
		}
		.photos-link {
			position: fixed;
			z-index: 1000;
			top: calc(env(safe-area-inset-top, 0px) + 18px);
			left: max(16px, 3vw);
			padding: 0;
			border: 0;
			background: transparent;
			font-family: "Helvetica Neue", Helvetica, Arial, sans-serif;
			font-size: 14px;
			color: var(--ink);
			opacity: 0.55;
			cursor: pointer;
		}
		.photos-link:hover {
			opacity: 1;
			text-decoration: underline;
			text-underline-offset: 3px;
		}
		.talk {
			position: fixed;
			z-index: 1000;
			left: 50%;
			top: calc(50% + 64px);
			display: flex;
			align-items: center;
			gap: 8px;
			width: min(380px, calc(100vw - 48px));
			padding: 8px 10px 8px 18px;
			border: 1px solid var(--ink);
			border-radius: 999px;
			background: var(--paper);
			font-family: "Helvetica Neue", Helvetica, Arial, sans-serif;
			transform: translateX(-50%);
		}
		.talk input {
			flex: 1;
			min-width: 0;
			border: 0;
			outline: none;
			background: transparent;
			font: inherit;
			color: var(--ink);
			padding: 0;
		}
		.talk button {
			border: 0;
			background: var(--ink);
			color: var(--paper);
			width: 30px;
			height: 30px;
			border-radius: 50%;
			font-size: 15px;
			cursor: pointer;
			flex: none;
		}
		.talk-note {
			position: fixed;
			z-index: 1000;
			left: 50%;
			transform: translateX(-50%);
			width: min(420px, calc(100vw - 48px));
			text-align: center;
			margin: 0;
			font-family: "Helvetica Neue", Helvetica, Arial, sans-serif;
			font-size: 13px;
			color: var(--ink);
			opacity: 0.8;
		}
		.talk-note a {
			color: inherit;
			text-decoration: underline;
			text-underline-offset: 2px;
		}
		@media (prefers-reduced-motion: reduce) {
			.it {
				opacity: 1;
			}
			.ph-on .it:not(.dr),
			.dr-on .it.dr {
				animation: none;
			}
			#mark {
				opacity: 1;
				animation: none;
			}
			* {
				transition: none !important;
			}
		}
	</style>
</svelte:head>

<main>
	<button
		class="photos-link"
		type="button"
		onclick={() => (showPhotos = true)}
		title="use your own photos"
		aria-label="change photos"
	>
		photos{localPics.length ? ` · ${localPics.length}` : ""}
	</button>
	<a class="signin" href="/auth">{user ? (user.username ?? user.email) : "sign in"}</a>
	<div id="stage" aria-hidden="true" bind:this={stage}></div>
	<div id="mark" role="img" aria-label="artirfs" bind:this={markEl}>
		<svg viewBox="0 0 1906 750" aria-hidden="true">
			<g transform="translate(0,750) scale(0.1,-0.1)"><path d={WORDMARK_PATH} /></g>
		</svg>
	</div>
	<form class="talk" bind:this={talkEl} onsubmit={submitIdea}>
		<input
			bind:value={ideaText}
			type="text"
			placeholder="talk to artirfs"
			autocomplete="off"
			aria-label="talk to artirfs"
		/>
		<button type="submit" aria-label="send" disabled={sending}>→</button>
	</form>
	{#if talkMessage}
		<p class="talk-note" bind:this={noteEl}>
			{talkMessage}
			{#if talkLink} <a href="/auth">sign in</a> to save your message as an idea.{/if}
		</p>
	{/if}
</main>

<PhotosPanel bind:open={showPhotos} />
