<script lang="ts">
	import { onMount } from "svelte";
	import { client } from "#lib/client";
	import type { SessionUser } from "#lib/client";
	import {
		checkBreach,
		createVaultKey,
		decryptEntry,
		deriveMasterKey,
		encryptEntry,
		openVaultKey,
		randomBytes,
		sealVaultKey
	} from "@artirfs/crypto";

	type Entry = {
		id: string;
		name: string;
		username: string;
		password: string;
		notes: string;
		totp: string;
	};

	let user: SessionUser | null = null;
	let loading = true;
	let message = "";

	let vaultExists = false;
	let storedSalt = "";

	let unlocked = false;
	let vaultKey: Uint8Array | null = null;
	let entries: Entry[] = [];

	let accountPassword = "";
	let totpSecret = "";
	let totpURI = "";
	let otpCode = "";

	let masterPassword = "";
	let masterPassword2 = "";
	let unlockPassword = "";

	let breachCount: number | null = null;
	let lockTimer: ReturnType<typeof setTimeout> | null = null;

	let editing = false;
	let editId: string | null = null;
	let editName = "";
	let editUsername = "";
	let editPassword = "";
	let editNotes = "";
	let editTotp = "";

	let generated = "";

	onMount(async () => {
		const { data } = await client.getSession();
		user = data?.user ?? null;
		loading = false;
		if (user) {
			const res = await fetch("/api/vault");
			const vault = await res.json();
			vaultExists = !!vault.exists;
			storedSalt = vault.salt ?? "";
		}
	});

	function strength(pw: string): string {
		let score = 0;
		if (pw.length >= 10) score++;
		if (pw.length >= 14) score++;
		if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score++;
		if (/\d/.test(pw)) score++;
		if (/[^a-zA-Z0-9]/.test(pw)) score++;
		return ["very weak", "weak", "ok", "good", "strong"][Math.min(score, 4)];
	}

	async function checkPasswordBreach(pw: string) {
		if (pw.length < 4) {
			breachCount = null;
			return;
		}
		breachCount = await checkBreach(pw);
	}

	async function enableTwoFactor() {
		message = "";
		const { data, error } = await client.twoFactor.enable({ password: accountPassword });
		if (error || !data) {
			message = `2fa: ${error?.message ?? "failed"}`;
			return;
		}
		const d = data as unknown as { secret?: string; totpURI?: string };
		totpSecret = d.secret ?? "";
		totpURI = d.totpURI ?? "";
		message = "add the secret to your authenticator app, then enter the code";
	}

	async function verifyTwoFactor() {
		message = "";
		const { error } = await client.twoFactor.verifyOtp({ code: otpCode });
		if (error) {
			message = `2fa: ${error.message ?? error.status}`;
			return;
		}
		message = "2FA enabled";
		await refreshSession();
	}

	async function refreshSession() {
		const { data } = await client.getSession();
		user = data?.user ?? null;
	}

	async function createVault() {
		message = "";
		if (masterPassword !== masterPassword2) {
			message = "passwords do not match";
			return;
		}
		if (masterPassword.length < 10) {
			message = "master password too short (min 10)";
			return;
		}
		const salt = randomBytes(16);
		const masterKey = await deriveMasterKey(masterPassword, salt);
		const key = await createVaultKey();
		const wrapped = await sealVaultKey(key, masterKey);
		const res = await fetch("/api/vault", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({
				wrappedKey: wrapped,
				salt: btoa(String.fromCharCode(...salt))
			})
		});
		if (!res.ok) {
			message = `vault: ${(await res.json()).error ?? res.status}`;
			return;
		}
		vaultExists = true;
		storedSalt = btoa(String.fromCharCode(...salt));
		vaultKey = key;
		unlocked = true;
		message = "vault created and unlocked";
		startLockTimer();
	}

	async function unlock() {
		message = "";
		const saltBytes = Uint8Array.from(atob(storedSalt), (c) => c.charCodeAt(0));
		const masterKey = await deriveMasterKey(unlockPassword, saltBytes);
		const vaultRes = await fetch("/api/vault");
		const vault = await vaultRes.json();
		const key = await openVaultKey(vault.wrappedKey ?? "", masterKey);
		if (!key) {
			message = "wrong master password";
			return;
		}
		const entriesRes = await fetch("/api/vault/entries");
		const entriesData = await entriesRes.json();
		entries = [];
		for (const raw of entriesData.entries ?? []) {
			const plain = await decryptEntry(raw.ciphertext, key);
			if (plain !== null) {
				try {
					const parsed = JSON.parse(plain);
					entries.push({ id: raw.id, ...parsed });
				} catch {
					message = "corrupted entry skipped";
				}
			} else {
				message = "corrupted entry skipped";
			}
		}
		vaultKey = key;
		unlocked = true;
		unlockPassword = "";
		message = message || "unlocked";
		startLockTimer();
	}

	function startLockTimer() {
		if (lockTimer) clearTimeout(lockTimer);
		lockTimer = setTimeout(lock, 5 * 60 * 1000);
	}

	function lock() {
		unlocked = false;
		vaultKey = null;
		entries = [];
		if (lockTimer) clearTimeout(lockTimer);
		message = "locked";
	}

	function generate() {
		const chars = "abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$%^&*-_=+";
		const limit = 256 - (256 % chars.length);
		const bytes = randomBytes(64);
		const picked: string[] = [];
		for (const b of bytes) {
			if (b >= limit) continue;
			picked.push(chars[b % chars.length]);
			if (picked.length === 20) break;
		}
		generated = picked.join("");
	}

	async function copy(text: string) {
		await navigator.clipboard.writeText(text);
	}

	function startEdit(entry: Entry | null) {
		editId = entry?.id ?? null;
		editName = entry?.name ?? "";
		editUsername = entry?.username ?? "";
		editPassword = entry?.password ?? "";
		editNotes = entry?.notes ?? "";
		editTotp = entry?.totp ?? "";
	}

	async function saveEntry() {
		if (!vaultKey) return;
		const payload = JSON.stringify({
			name: editName,
			username: editUsername,
			password: editPassword,
			notes: editNotes,
			totp: editTotp
		});
		const ciphertext = await encryptEntry(payload, vaultKey);
		const res = await fetch(editId ? `/api/vault/entries/${editId}` : "/api/vault/entries", {
			method: editId ? "PUT" : "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ ciphertext })
		});
		if (!res.ok) {
			message = "save failed";
			return;
		}
		if (!editId) {
			const created = await (await fetch("/api/vault/entries")).json();
			entries = [];
			for (const raw of created.entries ?? []) {
				const plain = await decryptEntry(raw.ciphertext, vaultKey);
				if (plain !== null) entries.push({ id: raw.id, ...JSON.parse(plain) });
			}
		} else {
			const idx = entries.findIndex((e) => e.id === editId);
			if (idx >= 0) entries[idx] = { id: editId, name: editName, username: editUsername, password: editPassword, notes: editNotes, totp: editTotp };
		}
		editId = null;
		editing = false;
		startLockTimer();
	}

	async function deleteEntry(id: string) {
		if (!vaultKey) return;
		await fetch(`/api/vault/entries/${id}`, { method: "DELETE" });
		entries = entries.filter((e) => e.id !== id);
	}
</script>

<main>
	<h1>artirfs vault</h1>
	<p class="note">zero-knowledge: not even artirfs can read this. open by design — see docs/VAULT.md</p>

	{#if loading}
		<p>loading…</p>
	{:else if !user}
		<p>sign in first.</p>
	{:else if !vaultExists}
		{#if !(user as unknown as { twoFactorEnabled?: boolean }).twoFactorEnabled}
			<h2>step 1 — enable 2FA (required, R31)</h2>
			{#if !totpSecret}
				<input bind:value={accountPassword} type="password" placeholder="account password" />
				<button onclick={enableTwoFactor}>enable 2FA</button>
			{:else}
				<p>secret: <code>{totpSecret}</code></p>
				<p>or open: <code>{totpURI}</code></p>
				<p class="small">add it to your authenticator app, then sign out and sign in again — you will be asked for the code</p>
			{/if}
		{:else}
			<h2>step 2 — create your vault</h2>
			<input bind:value={masterPassword} type="password" placeholder="master password (min 10)" />
			<p class="small">strength: {strength(masterPassword)}</p>
			<input bind:value={masterPassword2} type="password" placeholder="repeat master password" />
			<button onclick={createVault}>create vault</button>
			<p class="small">forgetting this password means losing the vault forever — that is the price of zero-knowledge</p>
		{/if}
	{:else if !unlocked}
		<h2>unlock</h2>
		<input bind:value={unlockPassword} type="password" placeholder="master password" />
		<button onclick={unlock}>unlock</button>
	{:else}
		<button onclick={lock}>lock</button>
		<h2>entries</h2>
		{#each entries as entry}
			<div class="entry">
				{#if editId === entry.id}
					<input bind:value={editName} placeholder="name" />
					<input bind:value={editUsername} placeholder="username" />
					<input bind:value={editPassword} placeholder="password" />
					<input bind:value={editTotp} placeholder="totp seed" />
					<input bind:value={editNotes} placeholder="notes" />
					<button onclick={saveEntry}>save</button>
				{:else}
					<strong>{entry.name || "(unnamed)"}</strong>
					{#if entry.username}<span> {entry.username}</span>{/if}
					<button onclick={() => { startEdit(entry); editing = true; }}>edit</button>
					<button onclick={() => { navigator.clipboard.writeText(entry.password); }}>copy</button>
					<button onclick={() => deleteEntry(entry.id)}>delete</button>
				{/if}
			</div>
		{/each}
		{#if editing}
			<h3>{editId ? "edit entry" : "new entry"}</h3>
			<input bind:value={editName} placeholder="name" />
			<input bind:value={editUsername} placeholder="username" />
			<input bind:value={editPassword} placeholder="password" />
			<button onclick={generate}>generate</button>
			{#if generated}
				<p class="small">{generated} <button onclick={() => { editPassword = generated; generated = ""; }}>use</button></p>
			{/if}
			<button onclick={async () => { breachCount = await checkBreach(editPassword); }}>check breach</button>
			{#if breachCount !== null}
				<p class="small">{breachCount === 0 ? "not in any known breach" : `appeared in ${breachCount} breaches — choose another`}</p>
			{/if}
			<input bind:value={editTotp} placeholder="totp seed (optional)" />
			<input bind:value={editNotes} placeholder="notes" />
			<button onclick={saveEntry}>save</button>
			<button onclick={() => { editing = false; }}>cancel</button>
		{:else}
			<button onclick={() => { startEdit(null); editing = true; }}>new entry</button>
		{/if}
	{/if}

	{#if message}<p class="msg">{message}</p>{/if}
</main>

<style>
	main {
		max-width: 30rem;
		margin: 3rem auto;
		font-family: ui-sans-serif, system-ui, sans-serif;
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}
	h1 { margin: 0; }
	.note { color: #888; margin: 0 0 1rem; }
	.small { color: #666; font-size: 0.8rem; margin: 0; }
	.entry {
		display: flex;
		gap: 0.5rem;
		align-items: center;
		border-bottom: 1px solid #eee;
		padding: 0.4rem 0;
	}
	input {
		padding: 0.5rem;
		border: 1px solid #ccc;
		border-radius: 4px;
	}
	button {
		padding: 0.4rem 0.7rem;
		border: none;
		border-radius: 4px;
		background: #111;
		color: #fff;
		cursor: pointer;
	}
	.msg { color: #b00; }
	code { background: #f4f4f4; padding: 0.1rem 0.3rem; border-radius: 3px; word-break: break-all; }
</style>
