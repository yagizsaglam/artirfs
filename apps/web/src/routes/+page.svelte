<script lang="ts">
	import { onMount } from "svelte";
	import { PUBLIC_TURNSTILE_SITE_KEY } from "$app/env/public";
	import { client } from "#lib/client";
	import type { SessionUser } from "#lib/client";

	interface TurnstileWindow extends Window {
		turnstile?: {
			render: (sel: string, opts: Record<string, unknown>) => void;
			reset?: () => void;
		};
	}

	let user: SessionUser | null = null;
	let signupEmail = "";
	let signupPassword = "";
	let signupUsername = "";
	let loginEmail = "";
	let loginPassword = "";
	let message = "";
	let turnstileToken: string | null = null;
	let captchaStatus: "loading" | "ready" | "error" | "expired" = "loading";
	let widgetRendered = false;
	let verifyEmail = "";

	const turnstileSiteKey = PUBLIC_TURNSTILE_SITE_KEY ?? "";

	function watchCaptchaTimeout() {
		setTimeout(() => {
			if (captchaStatus === "loading" && !turnstileToken) {
				console.warn("[artirfs] turnstile did not load in time", {
					turnstile: Boolean((window as TurnstileWindow).turnstile),
					widgetRendered
				});
				captchaStatus = "error";
			}
		}, 8000);
	}

	function tryRenderTurnstile() {
		const ts = (window as TurnstileWindow).turnstile;
		if (ts && !widgetRendered) {
			widgetRendered = true;
			try {
				ts.render("#artirfs-turnstile", {
					sitekey: turnstileSiteKey,
					appearance: "always",
					callback: (token: string) => {
						turnstileToken = token;
						captchaStatus = "ready";
					},
					"expired-callback": () => {
						turnstileToken = null;
						captchaStatus = "expired";
					},
					"error-callback": () => {
						captchaStatus = "error";
					}
				});
			} catch {
				captchaStatus = "error";
			}
			return;
		}
		if (captchaStatus === "loading") setTimeout(tryRenderTurnstile, 300);
	}

	function retryCaptcha() {
		captchaStatus = "loading";
		const ts = (window as TurnstileWindow).turnstile;
		if (ts && widgetRendered) {
			ts.reset?.();
		} else {
			if (!ts) {
				const script = document.createElement("script");
				script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js";
				script.async = true;
				document.head.appendChild(script);
			}
			widgetRendered = false;
			tryRenderTurnstile();
		}
		watchCaptchaTimeout();
	}

	onMount(() => {
		if (turnstileSiteKey) {
			tryRenderTurnstile();
			watchCaptchaTimeout();
		}
		client
			.getSession()
			.then(({ data }) => {
				user = data?.user ?? null;
			})
			.catch(() => {
				user = null;
			});
	});

	async function signup() {
		message = "";
		const { error } = await client.signUp.email(
			{
				email: signupEmail,
				password: signupPassword,
				username: signupUsername,
				name: signupUsername
			},
			turnstileToken
				? {
						headers: { "x-captcha-response": turnstileToken }
					}
				: undefined
		);
		if (error) message = `signup: ${error.message ?? error.status}`;
		else {
			verifyEmail = signupEmail;
			message = "signed up — verification email sent (check spam too)";
			const { data } = await client.getSession();
			user = data?.user ?? null;
		}
	}

	async function resendVerification() {
		message = "";
		const { error } = await client.sendVerificationEmail({ email: verifyEmail });
		if (error) message = `resend: ${error.message ?? error.status}`;
		else message = `verification email re-sent to ${verifyEmail} — check spam too`;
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

<svelte:head>
	{#if turnstileSiteKey}
		<script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>
	{/if}
</svelte:head>

<main>
	<h1>artirfs</h1>
	<p class="note">Built with DeepSeek with Yagiz</p>

	{#if user}
		<p>logged in as <strong>{user.email}</strong>{user.username ? ` (@${user.username})` : ""}</p>
		{#if !user.emailVerified}
			<p class="captcha-note">
				email not verified yet — <button onclick={resendVerification}>resend verification email</button>
			</p>
		{/if}
		<button onclick={logout}>sign out</button>
	{:else}
		<h2>sign in</h2>
		<input bind:value={loginEmail} type="email" placeholder="email" />
		<input bind:value={loginPassword} type="password" placeholder="password" />
		<button onclick={login}>sign in</button>

		<h2>sign up</h2>
		<input bind:value={signupUsername} type="text" placeholder="username" />
		<input bind:value={signupEmail} type="email" placeholder="email" />
		<input bind:value={signupPassword} type="password" placeholder="password (min 10)" />
		{#if turnstileSiteKey}
			<div id="artirfs-turnstile" data-sitekey={turnstileSiteKey}></div>
			{#if captchaStatus === "loading"}
				<p class="captcha-note">loading captcha…</p>
			{:else if captchaStatus === "error"}
				<p class="captcha-note">
					captcha didn't load — check your ad-blocker (allow artirfs.com and challenges.cloudflare.com), then
					<button onclick={retryCaptcha}>retry</button> or <a href="/">reload the page</a>
				</p>
			{:else if captchaStatus === "expired"}
				<p class="captcha-note">captcha expired — <button onclick={retryCaptcha}>solve again</button></p>
			{/if}
		{/if}
		<button onclick={signup} disabled={turnstileSiteKey !== "" && !turnstileToken}>sign up</button>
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
	.captcha-note {
		color: #777;
		font-size: 0.85rem;
		margin: 0;
	}
	.captcha-note button {
		background: none;
		color: #111;
		border: none;
		padding: 0;
		text-decoration: underline;
		cursor: pointer;
	}
</style>
