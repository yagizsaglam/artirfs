<script lang="ts">
	import { onMount } from "svelte";
	import {
		evaluateExpression,
		formatCalculatorResult,
		type AngleMode
	} from "#lib/calculator";

	type HistoryEntry = { expr: string; result: string };

	const KEY_HISTORY = "artirfs.calculator.history.v1";

	let expression = "";
	let result = "";
	let error = "";
	let angleMode: AngleMode = "deg";
	let lastAnswer: number | null = null;
	let history: HistoryEntry[] = [];

	const basicRows: { label: string; token: string; kind?: "fn" | "op" | "eq" | "clear" }[][] = [
		[
			{ label: "C", token: "C", kind: "clear" },
			{ label: "⌫", token: "back", kind: "clear" },
			{ label: "(", token: "(" },
			{ label: ")", token: ")" }
		],
		[
			{ label: "7", token: "7" },
			{ label: "8", token: "8" },
			{ label: "9", token: "9" },
			{ label: "÷", token: "/", kind: "op" }
		],
		[
			{ label: "4", token: "4" },
			{ label: "5", token: "5" },
			{ label: "6", token: "6" },
			{ label: "×", token: "*", kind: "op" }
		],
		[
			{ label: "1", token: "1" },
			{ label: "2", token: "2" },
			{ label: "3", token: "3" },
			{ label: "−", token: "-", kind: "op" }
		],
		[
			{ label: "0", token: "0" },
			{ label: ".", token: "." },
			{ label: "%", token: "%", kind: "op" },
			{ label: "+", token: "+", kind: "op" }
		]
	];

	const scienceButtons: { label: string; token: string }[] = [
		{ label: "sin", token: "sin(" },
		{ label: "cos", token: "cos(" },
		{ label: "tan", token: "tan(" },
		{ label: "√", token: "sqrt(" },
		{ label: "ln", token: "ln(" },
		{ label: "log", token: "log(" },
		{ label: "^", token: "^" },
		{ label: "!", token: "!" },
		{ label: "π", token: "pi" },
		{ label: "e", token: "e" },
		{ label: "Ans", token: "ans" }
	];

	function insert(token: string) {
		if (token === "ans") {
			if (lastAnswer === null) return;
			expression += formatCalculatorResult(lastAnswer);
			return;
		}
		expression += token;
		error = "";
	}

	function press(token: string, kind?: string) {
		if (kind === "clear") {
			if (token === "back") expression = expression.slice(0, -1);
			else {
				expression = "";
				result = "";
				error = "";
			}
			return;
		}
		if (kind === "eq") {
			calculate();
			return;
		}
		insert(token);
	}

	function calculate() {
		error = "";
		if (!expression.trim()) return;
		try {
			const value = evaluateExpression(expression, { angleMode });
			const formatted = formatCalculatorResult(value);
			lastAnswer = value;
			result = formatted;
			history = [{ expr: expression.trim(), result: formatted }, ...history].slice(0, 30);
			saveHistory();
		} catch (err) {
			result = "";
			error = err instanceof Error ? err.message : "could not calculate";
		}
	}

	function useHistory(entry: HistoryEntry) {
		expression = entry.expr;
		result = entry.result;
		error = "";
	}

	function clearHistory() {
		history = [];
		saveHistory();
	}

	function saveHistory() {
		try {
			localStorage.setItem(KEY_HISTORY, JSON.stringify(history));
		} catch {
			/* browser storage is blocked */
		}
	}

	onMount(() => {
		try {
			const raw = localStorage.getItem(KEY_HISTORY);
			if (raw) {
				const parsed = JSON.parse(raw);
				if (Array.isArray(parsed)) {
					history = parsed
						.filter(
							(h): h is HistoryEntry =>
								!!h && typeof h.expr === "string" && typeof h.result === "string"
						)
						.slice(0, 30);
				}
			}
		} catch {
			/* browser storage is blocked */
		}
	});
</script>

<svelte:head>
	<title>calculator — artirfs</title>
</svelte:head>

<main>
	<header class="top">
		<div>
			<h1>calculator</h1>
			<p class="note">public tool · no login · no tracking · runs entirely in your browser</p>
		</div>
		<div class="modes" role="group" aria-label="angle mode">
			<button type="button" class:on={angleMode === "deg"} onclick={() => (angleMode = "deg")}>DEG</button>
			<button type="button" class:on={angleMode === "rad"} onclick={() => (angleMode = "rad")}>RAD</button>
		</div>
	</header>

	<section class="calc">
		<div class="display">
			<input
				bind:value={expression}
				type="text"
				inputmode="text"
				autocomplete="off"
				spellcheck="false"
				placeholder="type a calculation or press buttons…"
				aria-label="expression"
				onkeydown={(e) => {
					if (e.key === "Enter") {
						e.preventDefault();
						calculate();
					}
				}}
			/>
			{#if result}<output class="result">{result}</output>{/if}
			{#if error}<p class="error">{error}</p>{/if}
		</div>

		<div class="science">
			{#each scienceButtons as b (b.label)}
				<button type="button" class="sci" onclick={() => insert(b.token)}>{b.label}</button>
			{/each}
		</div>

		<div class="pad">
			<div class="digits">
				{#each basicRows as row}
					{#each row as b (b.label)}
						<button
							type="button"
							class:op={b.kind === "op"}
							class:clear={b.kind === "clear"}
							onclick={() => press(b.token, b.kind)}
						>
							{b.label}
						</button>
					{/each}
				{/each}
			</div>
			<button type="button" class="equals" onclick={calculate}>=</button>
		</div>
	</section>

	<section class="history">
		<div class="history-head">
			<h2>history</h2>
			{#if history.length > 0}
				<button type="button" class="linkish" onclick={clearHistory}>clear history</button>
			{/if}
		</div>
		<p class="note">saved only in this browser — never sent to artirfs.</p>
		{#if history.length === 0}
			<p class="note">nothing yet.</p>
		{:else}
			{#each history as entry, i (i)}
				<button type="button" class="history-item" onclick={() => useHistory(entry)}>
					<span>{entry.expr}</span>
					<strong>= {entry.result}</strong>
				</button>
			{/each}
		{/if}
	</section>
</main>

<style>
	main {
		max-width: 34rem;
		margin: 2rem auto 3rem;
		padding: 0 1rem;
		font-family: ui-sans-serif, system-ui, sans-serif;
		color: #111;
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}
	.top {
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		gap: 1rem;
	}
	h1 {
		margin: 0 0 0.25rem;
		font-size: 1.4rem;
	}
	h2 {
		margin: 0;
		font-size: 0.95rem;
	}
	.note {
		margin: 0;
		color: #777;
		font-size: 0.82rem;
		line-height: 1.45;
	}
	.modes {
		display: flex;
		gap: 4px;
		flex: none;
	}
	.modes button {
		padding: 0.35rem 0.6rem;
		border: 1px solid #d9d7d1;
		border-radius: 8px;
		background: #fff;
		font: inherit;
		font-size: 0.75rem;
		cursor: pointer;
	}
	.modes button.on {
		background: #111;
		border-color: #111;
		color: #fff;
	}
	.calc {
		border: 1px solid #e2e0da;
		border-radius: 18px;
		background: #fff;
		padding: 1rem;
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
		box-shadow: 0 18px 40px -30px rgba(0, 0, 0, 0.35);
	}
	.display {
		display: flex;
		flex-direction: column;
		gap: 0.35rem;
		padding: 0.6rem 0.75rem;
		border-radius: 12px;
		background: #f6f5f2;
	}
	.display input {
		width: 100%;
		border: 0;
		outline: none;
		background: transparent;
		font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
		font-size: 1.1rem;
		color: #111;
	}
	.result {
		align-self: flex-end;
		font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
		font-size: 1.45rem;
		font-weight: 600;
		overflow-wrap: anywhere;
	}
	.error {
		margin: 0;
		font-size: 0.82rem;
		color: #8a1f1f;
	}
	.science {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.sci {
		flex: 1 1 3.2rem;
		padding: 0.55rem 0.35rem;
		border: 1px solid #e2e0da;
		border-radius: 10px;
		background: #faf9f6;
		font: inherit;
		font-size: 0.82rem;
		cursor: pointer;
	}
	.pad {
		display: grid;
		grid-template-columns: 1fr 4rem;
		gap: 8px;
	}
	.digits {
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		gap: 8px;
	}
	.digits button,
	.equals {
		min-height: 3rem;
		border: 1px solid #e2e0da;
		border-radius: 12px;
		background: #fff;
		font: inherit;
		font-size: 1rem;
		cursor: pointer;
	}
	.digits button.op {
		background: #f0efeb;
		font-weight: 600;
	}
	.digits button.clear {
		color: #8a1f1f;
	}
	.equals {
		border: 0;
		background: #111;
		color: #fff;
		font-size: 1.25rem;
	}
	button:hover {
		filter: brightness(0.97);
	}
	.history {
		border: 1px solid #e2e0da;
		border-radius: 16px;
		background: #fff;
		padding: 0.9rem 1rem;
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}
	.history-head {
		display: flex;
		justify-content: space-between;
		align-items: center;
	}
	.linkish {
		padding: 0;
		border: 0;
		background: transparent;
		font: inherit;
		font-size: 0.8rem;
		color: #666;
		text-decoration: underline;
		cursor: pointer;
	}
	.history-item {
		display: flex;
		justify-content: space-between;
		gap: 0.75rem;
		padding: 0.55rem 0.6rem;
		border: 0;
		border-radius: 8px;
		background: #f6f5f2;
		font: inherit;
		font-size: 0.85rem;
		text-align: left;
		cursor: pointer;
	}
	.history-item span {
		overflow-wrap: anywhere;
		color: #555;
	}
	.history-item strong {
		flex: none;
	}
</style>
