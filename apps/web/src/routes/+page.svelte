<script lang="ts">
	import { onMount } from "svelte";
	import { client } from "#lib/client";
	import type { SessionUser } from "#lib/client";

	let user: SessionUser | null = null;
	let signupEmail = "";
	let signupPassword = "";
	let signupUsername = "";
	let signupInvite = "";
	let loginEmail = "";
	let loginPassword = "";
	let message = "";

	onMount(async () => {
		const { data } = await client.getSession();
		user = data?.user ?? null;
	});

	async function signup() {
		message = "";
		const res = await fetch("/api/invite-signup", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({
				email: signupEmail,
				password: signupPassword,
				username: signupUsername,
				name: signupUsername,
				inviteCode: signupInvite
			})
		});
		const data = await res.json();
		if (!res.ok) message = `signup: ${data.error ?? res.status}`;
		else {
			message = "signed up";
			const { data: session } = await client.getSession();
			user = session?.user ?? null;
		}
	}

	async function login() {
		message = "";
		const { error } = await client.signIn.email({
			email: loginEmail,
			password: loginPassword
		});
		if (error) message = `login: ${error.message ?? error.status}`;
		else {
			message = "signed in";
			const { data } = await client.getSession();
			user = data?.user ?? null;
		}
	}

	async function logout() {
		await client.signOut();
		user = null;
		message = "signed out";
	}
</script>

<main>
	<h1>artirfs</h1>
	<p class="note">Built with DeepSeek with Yagiz</p>

	{#if user}
		<p>logged in as <strong>{user.email}</strong>{user.username ? ` (@${user.username})` : ""}</p>
		<button onclick={logout}>sign out</button>
	{:else}
		<h2>sign in</h2>
		<input bind:value={loginEmail} type="email" placeholder="email" />
		<input bind:value={loginPassword} type="password" placeholder="password" />
		<button onclick={login}>sign in</button>

		<h2>sign up (invite only)</h2>
		<input bind:value={signupUsername} type="text" placeholder="username" />
		<input bind:value={signupEmail} type="email" placeholder="email" />
		<input bind:value={signupInvite} type="text" placeholder="invite code" />
		<input bind:value={signupPassword} type="password" placeholder="password (min 10)" />
		<button onclick={signup}>sign up</button>
	{/if}

	{#if message}<p class="msg">{message}</p>{/if}
</main>

<style>
	main {
		max-width: 24rem;
		margin: 4rem auto;
		font-family: ui-sans-serif, system-ui, sans-serif;
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}
	h1 {
		margin: 0;
	}
	.note {
		color: #888;
		margin: 0 0 1rem;
	}
	input {
		padding: 0.5rem;
		border: 1px solid #ccc;
		border-radius: 4px;
	}
	button {
		padding: 0.5rem;
		border: none;
		border-radius: 4px;
		background: #111;
		color: #fff;
		cursor: pointer;
	}
	.msg {
		color: #b00;
	}
</style>
