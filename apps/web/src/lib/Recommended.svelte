<script lang="ts">
	import { onMount } from "svelte";
	import { page } from "$app/state";
	import { RECOMMENDATIONS, type Recommendation } from "#lib/recommendations";

	const KEY = "artirfs.recommended.v1";
	const SHOW_PATHS = new Set(["/"]);
	const DELAY_MS = 25_000;
	const COOLDOWN_MS = 24 * 60 * 60 * 1000;
	const VISIT_GAP_MS = 30 * 60 * 1000;

	let dismissed: string[] = [];
	let active: string | null = null;
	let visits = 0;
	let lastVisit = 0;
	let lastShownAt = 0;
	let firstSeen = 0;

	let ready = false;
	let firstCircle = false;
	let engaged = false;
	let delayPassed = false;
	let visible = false;

	let activeRec: Recommendation | null = null;
	let nextRec: Recommendation | null = null;
	let timer: ReturnType<typeof setTimeout> | undefined;

	function save() {
		try {
			localStorage.setItem(
				KEY,
				JSON.stringify({ dismissed, active, visits, lastVisit, lastShownAt, firstSeen })
			);
		} catch {
			/* browser storage is blocked */
		}
	}

	function evaluate() {
		if (!ready || firstCircle || !SHOW_PATHS.has(page.url.pathname) || !delayPassed) {
			visible = false;
			activeRec = null;
			nextRec = null;
			return;
		}
		const now = Date.now();
		const inCooldown = lastShownAt > 0 && now - lastShownAt < COOLDOWN_MS;
		if (inCooldown) {
			visible = false;
			activeRec = null;
			nextRec = null;
			return;
		}
		const returning = visits >= 2;
		const engagedReader = engaged;
		if (!returning && !engagedReader) {
			visible = false;
			activeRec = null;
			nextRec = null;
			return;
		}
		if (active) {
			const rec = RECOMMENDATIONS.find((r) => r.id === active) ?? null;
			activeRec = rec;
			nextRec = null;
			visible = Boolean(rec) && rec?.href !== page.url.pathname;
			if (visible) {
				lastShownAt = now;
				save();
			}
			return;
		}
		const rec =
			RECOMMENDATIONS.find(
				(r) => !dismissed.includes(r.id) && r.href !== page.url.pathname
			) ?? null;
		activeRec = null;
		nextRec = rec;
		visible = Boolean(rec);
		if (visible) {
			lastShownAt = now;
			save();
		}
	}

	function markEngaged() {
		if (engaged) return;
		engaged = true;
		evaluate();
	}

	function onScroll() {
		if (window.scrollY > 120) markEngaged();
	}

	function accept(rec: Recommendation) {
		active = rec.id;
		dismissed = dismissed.filter((id) => id !== rec.id);
		lastShownAt = 0;
		save();
		visible = false;
		if (rec.href !== page.url.pathname) location.href = rec.href;
	}

	function dismiss(rec: Recommendation) {
		if (!dismissed.includes(rec.id)) dismissed = [...dismissed, rec.id];
		if (active === rec.id) active = null;
		lastShownAt = 0;
		save();
		visible = false;
		evaluate();
	}

	onMount(() => {
		const now = Date.now();
		try {
			const raw = localStorage.getItem(KEY);
			if (raw) {
				const parsed = JSON.parse(raw);
				if (Array.isArray(parsed?.dismissed)) {
					dismissed = parsed.dismissed.filter((id: unknown): id is string => typeof id === "string");
				}
				if (typeof parsed?.active === "string") active = parsed.active;
				if (typeof parsed?.visits === "number") visits = parsed.visits;
				if (typeof parsed?.lastVisit === "number") lastVisit = parsed.lastVisit;
				if (typeof parsed?.lastShownAt === "number") lastShownAt = parsed.lastShownAt;
				if (typeof parsed?.firstSeen === "number") firstSeen = parsed.firstSeen;
			}
		} catch {
			/* browser storage is blocked */
		}
		if (!firstSeen) firstSeen = now;
		if (!lastVisit || now - lastVisit > VISIT_GAP_MS) visits += 1;
		lastVisit = now;
		save();
		ready = true;

		fetch("/api/config")
			.then((res) => (res.ok ? res.json() : null))
			.then((cfg) => {
				firstCircle = Boolean((cfg as { firstCircle?: boolean } | null)?.firstCircle);
				evaluate();
			})
			.catch(() => {});

		timer = setTimeout(() => {
			delayPassed = true;
			evaluate();
		}, DELAY_MS);

		window.addEventListener("scroll", onScroll, { passive: true });
		window.addEventListener("pointerdown", markEngaged, { passive: true });
		window.addEventListener("keydown", markEngaged);
		window.addEventListener("touchstart", markEngaged, { passive: true });
		evaluate();

		return () => {
			if (timer) clearTimeout(timer);
			window.removeEventListener("scroll", onScroll);
			window.removeEventListener("pointerdown", markEngaged);
			window.removeEventListener("keydown", markEngaged);
			window.removeEventListener("touchstart", markEngaged);
		};
	});

	$: if (ready) {
		page.url.pathname;
		evaluate();
	}
</script>

{#if ready && visible && activeRec}
	{@const rec = activeRec}
	<div class="rec-chip" role="status" data-artirfs-id="recommended">
		<span class="tag">recommended</span>
		<span class="title">{rec.title}</span>
		{#if rec.href !== page.url.pathname}
			<a href={rec.href}>open</a>
		{/if}
		<button type="button" onclick={() => dismiss(rec)}>revert to default</button>
	</div>
{:else if ready && visible && nextRec}
	{@const rec = nextRec}
	<aside class="rec-card" aria-label="recommended page" data-artirfs-id="recommended">
		<p class="eyebrow">recommended by artirfs</p>
		<p class="title">{rec.title}</p>
		<p class="pitch">{rec.pitch}</p>
		<p class="note">{rec.note}</p>
		<div class="actions">
			<button type="button" class="try" onclick={() => accept(rec)}>try it</button>
			<button type="button" class="no" onclick={() => dismiss(rec)}>no thanks</button>
		</div>
	</aside>
{/if}

<style>
	.rec-card,
	.rec-chip {
		position: fixed;
		z-index: 1100;
		left: 18px;
		bottom: 18px;
		font-family: "Helvetica Neue", Helvetica, Arial, sans-serif;
		color: #111;
	}
	.rec-card {
		width: min(270px, calc(100vw - 32px));
		display: flex;
		flex-direction: column;
		gap: 4px;
		padding: 14px 15px;
		border: 1px solid rgba(255, 255, 255, 0.75);
		border-radius: 18px;
		background: rgba(255, 255, 255, 0.78);
		backdrop-filter: blur(24px) saturate(1.2);
		-webkit-backdrop-filter: blur(24px) saturate(1.2);
		box-shadow:
			0 1px 0 rgba(255, 255, 255, 0.7) inset,
			0 22px 50px -26px rgba(0, 0, 0, 0.45);
		animation: appear 0.35s cubic-bezier(0.2, 0.7, 0.2, 1);
	}
	@keyframes appear {
		from {
			opacity: 0;
			transform: translateY(10px);
		}
		to {
			opacity: 1;
			transform: none;
		}
	}
	.eyebrow {
		margin: 0 0 2px;
		font-size: 9px;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: rgba(17, 17, 17, 0.42);
	}
	.title {
		margin: 0;
		font-family: "Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif;
		font-size: 18px;
		font-weight: 400;
	}
	.pitch {
		margin: 2px 0 0;
		font-size: 12px;
		line-height: 1.5;
		color: rgba(17, 17, 17, 0.66);
	}
	.note {
		margin: 4px 0 0;
		font-size: 10px;
		line-height: 1.4;
		color: rgba(17, 17, 17, 0.4);
	}
	.actions {
		display: flex;
		gap: 7px;
		margin-top: 8px;
	}
	button {
		padding: 6px 12px;
		border-radius: 999px;
		font: inherit;
		font-size: 11.5px;
		cursor: pointer;
	}
	.try {
		border: 0;
		background: #111;
		color: #f6f5f2;
	}
	.no {
		border: 1px solid rgba(17, 17, 17, 0.18);
		background: transparent;
		color: rgba(17, 17, 17, 0.7);
	}
	.no:hover {
		background: rgba(17, 17, 17, 0.05);
		color: #111;
	}
	.rec-chip {
		display: inline-flex;
		align-items: center;
		gap: 7px;
		padding: 7px 12px;
		border: 1px solid rgba(255, 255, 255, 0.7);
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.8);
		backdrop-filter: blur(20px);
		-webkit-backdrop-filter: blur(20px);
		box-shadow: 0 12px 30px -18px rgba(0, 0, 0, 0.45);
		font-size: 11.5px;
	}
	.rec-chip .tag {
		font-size: 8.5px;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: rgba(17, 17, 17, 0.45);
	}
	.rec-chip .title {
		font-family: inherit;
		font-size: 11.5px;
		font-weight: 600;
	}
	.rec-chip a {
		color: #111;
		text-underline-offset: 2px;
	}
	.rec-chip button {
		padding: 0;
		border: 0;
		background: transparent;
		font-size: 11px;
		color: rgba(17, 17, 17, 0.55);
		text-decoration: underline;
		text-underline-offset: 2px;
	}
	@media (max-width: 720px) {
		.rec-card,
		.rec-chip {
			left: 12px;
			bottom: 12px;
		}
		.rec-card {
			width: min(230px, calc(100vw - 110px));
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.rec-card {
			animation: none;
		}
	}
</style>
