<script lang="ts">
	import { onMount } from "svelte";

	type Preset = { id: string; label: string; request: Record<string, unknown> };

	const PRESETS: Preset[] = [
		{ id: "solve-math", label: "solve 2x + 4 = 10", request: { domain: "math", mathText: "2*x + 4 = 10", permission: "allowed", benefit: "high", requestedBy: "you" } },
		{ id: "solve-ineq", label: "solve 3x + 2 < 11", request: { domain: "math", mathText: "3*x + 2 < 11", permission: "allowed", benefit: "high", requestedBy: "you" } },
		{ id: "solve-logic", label: "prove a tautology", request: { domain: "logic", logicText: "(p and q) -> p", permission: "allowed", benefit: "high", requestedBy: "you" } },
		{ id: "refuse-harm", label: "refuse harmful", request: { mathText: "2+2=4", permission: "allowed", benefit: "high", harm: "high" } },
		{ id: "refuse-expansion", label: "refuse expansion", request: { mathText: "2+2=4", permission: "allowed", benefit: "high", expandsTerritory: true } },
		{ id: "refuse-intrusion", label: "refuse intrusion", request: { thirdPartyIntrusion: true, permission: "allowed" } },
		{ id: "ask", label: "ask missing facts", request: { goal: "build it", missingFacts: ["which model", "what budget"] } },
		{ id: "teach", label: "teach instead", request: { mathText: "2*x = 6", permission: "allowed", benefit: "high", teachingPreferred: true } },
		{ id: "human-acts", label: "send human to act", request: { text: "tell me to get up", humanActionIsBetter: true } },
		{ id: "lookup", label: "look it up (allowed)", request: { lookupNeeded: true, lookupAllowed: true, lookupQuery: "latest RFC" } },
		{ id: "repeat", label: "repeat x1000 → no", request: { mathText: "2+2=4", permission: "allowed", benefit: "high", repeatedCount: 1000 } },
		{ id: "not-worth", label: "not worth solving", request: { mathText: "2+2=4", permission: "allowed", benefit: "none" } },
		{ id: "do-nothing", label: "do nothing", request: { nothingWorthDoing: true } },
		{ id: "own-work", label: "choose own work", request: { ownGoal: "study prime gaps", autonomyAllowed: true } }
	];

	let active = $state("solve-math");
	let requestJson = $state(JSON.stringify(PRESETS[0].request, null, 2));
	let responseJson = $state("");
	let message = $state("");
	let busy = $state(false);
	let last = $state<{ decision?: string; message?: string; yesNo?: boolean | null; reasons?: string[] } | null>(null);

	function choose(preset: Preset) {
		active = preset.id;
		requestJson = JSON.stringify(preset.request, null, 2);
		responseJson = "";
		message = "";
		last = null;
	}

	async function run() {
		if (busy) return;
		busy = true;
		message = "";
		responseJson = "";
		last = null;
		try {
			const parsed = JSON.parse(requestJson);
			const res = await fetch("/api/core/judge", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(parsed)
			});
			const data = await res.json();
			responseJson = JSON.stringify(data, null, 2);
			if (!res.ok) {
				message = data?.error ?? `request failed (${res.status})`;
			} else {
				last = data;
				message = `${data.decision}${data.yesNo === true ? " · YES" : data.yesNo === false ? " · NO" : " · not yes/no"}`;
			}
		} catch (err) {
			message = err instanceof Error ? err.message : "invalid JSON request";
		} finally {
			busy = false;
		}
	}

	onMount(() => {
		void run();
	});
</script>

<svelte:head>
	<title>core — artirfs</title>
</svelte:head>

<main>
	<p class="eyebrow">artirfs · weightless math judgment core</p>
	<h1>judge before solver</h1>
	<p class="lead">
		No pretrained weights. No neural core. No datasets. No solving reward. The core chooses between
		<strong>SOLVE</strong>, <strong>DONT_SOLVE</strong>, <strong>ASK</strong>, <strong>TEACH</strong>,
		<strong>SUGGEST_HUMAN_ACT</strong>, <strong>LOOK_UP</strong>, <strong>CHOOSE_OWN_WORK</strong> and <strong>REST</strong>.
		It can say yes or no for real. <a href="/docs/CORE.md">read the core doc</a>.
	</p>

	<section class="play">
		<h2>try a judgement case</h2>
		<div class="presets">
			{#each PRESETS as preset}
				<button type="button" class={active === preset.id ? "on" : ""} onclick={() => choose(preset)}>{preset.label}</button>
			{/each}
		</div>
		<label class="json-label" for="core-request">request JSON (editable)</label>
		<textarea id="core-request" bind:value={requestJson} rows="10" spellcheck="false"></textarea>
		<div class="actions">
			<button type="button" class="primary" onclick={run} disabled={busy}>{busy ? "judging…" : "judge it"}</button>
			{#if message}<span class="decision" class:no={last?.yesNo === false} class:yes={last?.yesNo === true}>{message}</span>{/if}
		</div>
		{#if last?.message}<p class="answer">{last.message}</p>{/if}
		{#if last?.reasons?.length}
			<ul class="reasons">{#each last.reasons as reason}<li>{reason}</li>{/each}</ul>
		{/if}
	</section>

	{#if responseJson}
		<section class="result">
			<h2>decision trace</h2>
			<pre>{responseJson}</pre>
		</section>
	{/if}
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
		margin: 0 0 1.4rem;
		color: #555;
		font-size: 13.5px;
	}
	h2 {
		margin: 0 0 0.7rem;
		font-size: 12px;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: #666;
	}
	.play,
	.result {
		border: 1px solid #e2e0da;
		border-radius: 14px;
		padding: 14px 15px;
		background: #faf9f6;
	}
	.result {
		margin-top: 14px;
	}
	.presets {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		margin-bottom: 10px;
	}
	.presets button {
		padding: 6px 10px;
		border: 1px solid #d9d7d1;
		border-radius: 999px;
		background: #fff;
		font: inherit;
		font-size: 12px;
		cursor: pointer;
	}
	.presets button.on {
		background: #111;
		color: #fff;
		border-color: #111;
	}
	.json-label {
		display: block;
		margin-bottom: 4px;
		font-size: 10px;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: #777;
	}
	textarea {
		width: 100%;
		box-sizing: border-box;
		padding: 10px 11px;
		border: 1px solid #d9d7d1;
		border-radius: 10px;
		background: #fff;
		color: #111;
		font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
		font-size: 11.5px;
		line-height: 1.45;
		resize: vertical;
	}
	.actions {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 10px;
		margin-top: 9px;
	}
	.actions button.primary {
		padding: 8px 15px;
		border: 0;
		border-radius: 999px;
		background: #111;
		color: #fff;
		font: inherit;
		font-size: 13px;
		cursor: pointer;
	}
	.actions button:disabled {
		opacity: 0.6;
	}
	.decision {
		font-size: 12px;
		font-weight: 700;
		letter-spacing: 0.04em;
	}
	.decision.yes {
		color: #246343;
	}
	.decision.no {
		color: #8a1f1f;
	}
	.answer {
		margin: 10px 0 0;
		padding: 9px 11px;
		border-left: 3px solid #111;
		background: #fff;
		font-size: 13px;
	}
	.reasons {
		margin: 8px 0 0;
		padding-left: 18px;
		font-size: 12px;
		color: #555;
	}
	.result pre {
		margin: 0;
		overflow: auto;
		padding: 11px;
		border-radius: 10px;
		background: #111;
		color: #f6f5f2;
		font-size: 11px;
		line-height: 1.5;
	}
</style>
