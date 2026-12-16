<script lang="ts">
	import {
		DESIGN_MODEL_PROMPT,
		darkUserDesign,
		defaultUserDesign,
		inferLocalDesignInstruction,
		lightUserDesign,
		normalizeUserDesign,
		parseDesignResponse,
		type UserDesign
	} from "#lib/design";

	type DockUser = { id: string; name?: string | null; username?: string | null; displayName?: string | null };

	let { user, design, onchange }: { user: DockUser; design: UserDesign; onchange: (next: UserDesign) => void } = $props();

	const KEY_API = "artirfs.chat.key";
	const HIDDEN_OPTIONS: [UserDesign["hidden"][number], string][] = [
		["nav", "nav"],
		["ask-creator", "ask creator"],
		["recommended", "recommended"],
		["legal", "legal"],
		["mark", "wordmark"],
		["talk", "talk bar"]
	];
	const THEME_MODES = ["default", "dark", "custom"] as const;

	let open = $state(false);
	let draft = $state<UserDesign>(defaultUserDesign());
	let instruction = $state("");
	let note = $state("");
	let error = $state("");
	let busy = $state(false);
	let saving = $state(false);

	function cloneDesign(value: UserDesign): UserDesign {
		return {
			version: 1,
			theme: value.theme,
			tokens: { ...value.tokens },
			customCss: value.customCss,
			hidden: [...value.hidden],
			copy: { ...value.copy }
		};
	}

	$effect(() => {
		if (!open) draft = cloneDesign(design);
	});

	function toggle() {
		open = !open;
		note = "";
		error = "";
		if (open) draft = cloneDesign(design);
	}

	async function persist(next: UserDesign, successNote: string) {
		saving = true;
		error = "";
		note = "";
		try {
			const res = await fetch("/api/design", {
				method: "PUT",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(next)
			});
			const body = (await res.json().catch(() => null)) as { design?: unknown; error?: string } | null;
			if (!res.ok || !body?.design) throw new Error(body?.error ?? "could not save your design");
			const saved = normalizeUserDesign(body.design);
			onchange(saved);
			draft = cloneDesign(saved);
			note = successNote;
			return true;
		} catch (err) {
			error = err instanceof Error ? err.message : "could not save your design";
			return false;
		} finally {
			saving = false;
		}
	}

	async function saveDraft() {
		if (saving) return;
		await persist(cloneDesign(draft), "saved to your account");
	}

	async function applyPreset(kind: "default" | "dark") {
		if (saving) return;
		if (kind === "default") {
			const next = lightUserDesign(draft);
			draft = cloneDesign(next);
			await persist(next, "back to artirfs default");
		} else {
			const next = darkUserDesign(draft);
			draft = cloneDesign(next);
			await persist(next, "dark mode applied across your account");
		}
	}

	async function resetDesign() {
		if (saving) return;
		saving = true;
		error = "";
		note = "";
		try {
			const res = await fetch("/api/design", { method: "DELETE" });
			const body = (await res.json().catch(() => null)) as { design?: unknown; error?: string } | null;
			if (!res.ok) throw new Error(body?.error ?? "could not reset your design");
			const next = normalizeUserDesign(body?.design ?? defaultUserDesign());
			onchange(next);
			draft = cloneDesign(next);
			instruction = "";
			note = "reset — artirfs default again";
		} catch (err) {
			error = err instanceof Error ? err.message : "could not reset your design";
		} finally {
			saving = false;
		}
	}

	async function askDeepSeek(promptText: string, current: UserDesign): Promise<UserDesign | null> {
		let key = "";
		try {
			key = localStorage.getItem(KEY_API) ?? "";
		} catch {
			/* browser storage blocked */
		}
		if (!key) {
			error = "add your DeepSeek API key in chat settings to redesign by describing anything — presets and CSS work without a key.";
			return null;
		}
		const controller = new AbortController();
		const timer = setTimeout(() => controller.abort(), 180_000);
		try {
			const currentForPrompt = JSON.stringify(current).slice(0, 50000);
			const res = await fetch("https://api.deepseek.com/chat/completions", {
				method: "POST",
				signal: controller.signal,
				headers: {
					"Content-Type": "application/json",
					Authorization: `Bearer ${key}`
				},
				body: JSON.stringify({
					model: "deepseek-flash",
					stream: false,
					thinking: { type: "disabled" },
					temperature: 0.45,
					max_tokens: 8000,
					messages: [
						{ role: "system", content: DESIGN_MODEL_PROMPT },
						{
							role: "user",
							content: `Current design JSON:\n${currentForPrompt}\n\nRequested change:\n${promptText}\n\nReturn the complete updated JSON design only.`
						}
					]
				})
			});
			if (!res.ok) {
				if (res.status === 401) throw new Error("the key was not accepted — check it in chat settings.");
				if (res.status === 402) throw new Error("this DeepSeek account has no credit right now.");
				if (res.status === 429) throw new Error("too many design requests — wait a moment and try again.");
				throw new Error(`the design teacher did not answer (${res.status}).`);
			}
			const data = await res.json();
			const raw = String(data?.choices?.[0]?.message?.content ?? "");
			if (!raw) throw new Error("the design teacher sent an empty answer — try again.");
			const parsed = parseDesignResponse(raw, current);
			if (!parsed) throw new Error("the design teacher returned an invalid design — try again.");
			return parsed;
		} catch (err) {
			if (err instanceof DOMException && err.name === "AbortError") error = "the design teacher took too long — try again.";
			else error = err instanceof Error ? err.message : "could not reach the design teacher — check your connection.";
			return null;
		} finally {
			clearTimeout(timer);
		}
	}

	async function describe() {
		const text = instruction.trim();
		if (!text || busy || saving) return;
		error = "";
		note = "";
		const local = inferLocalDesignInstruction(text, draft);
		if (local) {
			draft = cloneDesign(local);
			const ok = await persist(local, "applied to your account");
			if (ok) instruction = "";
			return;
		}
		busy = true;
		try {
			const next = await askDeepSeek(text, draft);
			if (!next) return;
			draft = cloneDesign(next);
			const ok = await persist(next, "artirfs changed your design");
			if (ok) instruction = "";
		} finally {
			busy = false;
		}
	}

	function toggleHidden(id: UserDesign["hidden"][number]) {
		const has = draft.hidden.includes(id);
		draft = {
			...draft,
			hidden: has ? draft.hidden.filter((x) => x !== id) : [...draft.hidden, id]
		};
	}

	function onKeydown(e: KeyboardEvent) {
		if (e.key === "Escape") open = false;
		if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "d") {
			e.preventDefault();
			toggle();
		}
	}
</script>

<svelte:window onkeydown={onKeydown} />

<div class="design-dock" data-artirfs-design-ui>
	{#if open}
		<button type="button" class="design-veil" aria-label="close design" onclick={() => (open = false)}></button>
		<aside class="design-panel" aria-label="your artirfs design">
			<header>
				<div>
					<p class="eyebrow">only your account · public artirfs stays artirfs</p>
					<h2>your design</h2>
				</div>
				<button type="button" class="close" aria-label="close design" onclick={() => (open = false)}>×</button>
			</header>
			<p class="hint">
				describe anything — colors, dark mode, fonts, layout, backgrounds, cards, motion, text, what is visible.
				it changes every artirfs page for <strong>{user.displayName || user.username || user.name || "you"}</strong> only.
			</p>

			<label class="field-label" for="design-instruction">tell artirfs how your artirfs should be</label>
			<textarea
				id="design-instruction"
				bind:value={instruction}
				rows="3"
				maxlength="2000"
				placeholder="make everything dark with soft neon edges and huge serif type…"
				disabled={busy || saving}
			></textarea>
			<div class="actions">
				<button type="button" class="primary" onclick={describe} disabled={busy || saving || !instruction.trim()}>
					{busy ? "artirfs is designing…" : "apply by describing"}
				</button>
				<button type="button" onclick={() => applyPreset("dark")} disabled={saving}>dark mode</button>
				<button type="button" onclick={() => applyPreset("default")} disabled={saving}>light default</button>
			</div>
			{#if note}<p class="note ok">{note}</p>{/if}
			{#if error}<p class="note err">{error}</p>{/if}

			<details class="more">
				<summary>more control</summary>
				<div class="more-body">
					<p class="fine">hide on your account</p>
					<div class="checks">
						{#each HIDDEN_OPTIONS as [id, label]}
							<label class="check">
								<input type="checkbox" checked={draft.hidden.includes(id)} onchange={() => toggleHidden(id)} />
								<span>{label}</span>
							</label>
						{/each}
					</div>
					<p class="fine">custom CSS (advanced)</p>
					<textarea class="css" bind:value={draft.customCss} rows="7" spellcheck="false" placeholder={`body { background: #101014; color: #f5f5f5; }`}></textarea>
					<p class="fine">theme mode</p>
					<div class="actions">
						{#each THEME_MODES as mode}
							<button
								type="button"
								class:chosen={draft.theme === mode}
								onclick={() => (draft = { ...draft, theme: mode })}
							>{mode}</button>
						{/each}
					</div>
				</div>
			</details>

			<footer class="actions foot">
				<button type="button" class="primary" onclick={saveDraft} disabled={saving || busy}>
					{saving ? "saving…" : "save & apply"}
				</button>
				<button type="button" class="quiet" onclick={resetDesign} disabled={saving || busy}>reset mine</button>
			</footer>
			<p class="fine">describe-by-words uses the locked deepseek-flash teacher with your browser key from chat settings; presets and CSS work without a key. changes never touch the logged-out homepage or anyone else.</p>
		</aside>
	{/if}

	<button type="button" class="design-tab" class:open aria-expanded={open} onclick={toggle} title="design your artirfs (Ctrl/Cmd+Shift+D)">
		design
	</button>
</div>

<style>
	.design-dock {
		font-family: "Helvetica Neue", Helvetica, Arial, sans-serif;
		color: #111;
	}
	.design-tab {
		position: fixed;
		z-index: 1600;
		right: max(16px, 3vw);
		bottom: max(16px, env(safe-area-inset-bottom, 0px));
		padding: 7px 12px;
		border: 1px solid rgba(255, 255, 255, 0.65);
		border-radius: 999px;
		background: rgba(17, 17, 17, 0.86);
		color: #fff;
		font: inherit;
		font-size: 12px;
		cursor: pointer;
		box-shadow: 0 10px 24px -14px rgba(0, 0, 0, 0.5);
	}
	.design-tab:hover,
	.design-tab.open {
		background: #111;
	}
	.design-veil {
		position: fixed;
		inset: 0;
		z-index: 1650;
		border: 0;
		background: rgba(10, 10, 12, 0.28);
		cursor: default;
	}
	.design-panel {
		position: fixed;
		z-index: 1700;
		right: 16px;
		top: 16px;
		bottom: 16px;
		width: min(420px, calc(100vw - 32px));
		overflow: auto;
		padding: 20px;
		border: 1px solid rgba(255, 255, 255, 0.8);
		border-radius: 22px;
		background: rgba(255, 255, 255, 0.94);
		backdrop-filter: blur(28px) saturate(1.2);
		color: #111;
		box-shadow: 0 30px 80px -28px rgba(0, 0, 0, 0.55);
		display: flex;
		flex-direction: column;
		gap: 9px;
	}
	.design-panel header {
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		gap: 12px;
	}
	.eyebrow {
		margin: 0 0 3px;
		font-size: 9px;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: #777;
	}
	.design-panel h2 {
		margin: 0;
		font-family: "Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif;
		font-size: 24px;
		font-weight: 400;
	}
	.close {
		width: 30px;
		height: 30px;
		border: 1px solid #ddd;
		border-radius: 50%;
		background: #fff;
		color: #111;
		font-size: 18px;
		line-height: 1;
		cursor: pointer;
	}
	.hint,
	.fine {
		margin: 0;
		font-size: 11.5px;
		line-height: 1.45;
		color: #555;
	}
	.field-label,
	.fine {
		font-size: 10px;
		letter-spacing: 0.07em;
		text-transform: uppercase;
		color: #666;
	}
	.design-panel textarea {
		width: 100%;
		box-sizing: border-box;
		padding: 10px 11px;
		border: 1px solid #d9d7d1;
		border-radius: 12px;
		background: #fff;
		color: #111;
		font: inherit;
		font-size: 13px;
		line-height: 1.45;
		resize: vertical;
	}
	.design-panel textarea.css {
		font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
		font-size: 11.5px;
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 7px;
	}
	.actions button {
		padding: 8px 11px;
		border: 1px solid #d9d7d1;
		border-radius: 999px;
		background: #fff;
		color: #111;
		font: inherit;
		font-size: 12px;
		cursor: pointer;
	}
	.actions button.primary {
		border-color: #111;
		background: #111;
		color: #fff;
	}
	.actions button.chosen {
		border-color: #111;
		background: #e9e6df;
	}
	.actions button:disabled {
		opacity: 0.55;
		cursor: default;
	}
	.actions button.quiet {
		color: #777;
	}
	.note {
		margin: 0;
		font-size: 12px;
		line-height: 1.4;
	}
	.note.ok {
		color: #246343;
	}
	.note.err {
		color: #9a1f1f;
	}
	.more {
		border-top: 1px solid #ebe9e4;
		padding-top: 8px;
	}
	.more summary {
		font-size: 12px;
		cursor: pointer;
		color: #333;
	}
	.more-body {
		display: flex;
		flex-direction: column;
		gap: 8px;
		padding-top: 8px;
	}
	.checks {
		display: flex;
		flex-wrap: wrap;
		gap: 6px 12px;
	}
	.check {
		display: flex;
		align-items: center;
		gap: 5px;
		font-size: 12px;
	}
	.foot {
		border-top: 1px solid #ebe9e4;
		padding-top: 10px;
	}
	@media (max-width: 600px) {
		.design-panel {
			left: 10px;
			right: 10px;
			top: 10px;
			bottom: 10px;
			width: auto;
			padding: 16px;
		}
	}
</style>
