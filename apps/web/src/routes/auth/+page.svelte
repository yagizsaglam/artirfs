<script lang="ts">
	import { onMount } from "svelte";
	import { goto } from "$app/navigation";
	import { page } from "$app/state";
	import { PUBLIC_TURNSTILE_SITE_KEY } from "$app/env/public";
	import { client } from "#lib/client";
	import { passwordStrength } from "#lib/password";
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
	let signupName = "";
	let signupInvite = "";
	let loginEmail = "";
	let loginPassword = "";
	let message = "";
	let turnstileToken: string | null = null;
	let captchaStatus: "loading" | "ready" | "error" | "expired" = "loading";
	let widgetRendered = false;
	let verifyEmail = "";
	let currentPassword = "";
	let newPassword = "";
	let needsPasswordUpgrade = false;

	$: signupStrength = passwordStrength(signupPassword);
	$: newPasswordStrength = passwordStrength(newPassword);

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
		try {
			signupName = localStorage.getItem("artirfs.chat.name") ?? "";
		} catch {
			/* browser storage is blocked */
		}
		if (turnstileSiteKey) {
			tryRenderTurnstile();
			watchCaptchaTimeout();
		}
		client
			.getSession()
			.then(async ({ data }) => {
				user = data?.user ?? null;
				await refreshPasswordStatus();
			})
			.catch(() => {
				user = null;
			});
	});

	async function refreshPasswordStatus() {
		if (!user) return;
		const res = await fetch("/api/password-status");
		if (res.ok) {
			const data = (await res.json()) as { needsUpgrade?: boolean };
			needsPasswordUpgrade = Boolean(data.needsUpgrade);
		}
	}

	function nextPath(): string {
		const next = page.url.searchParams.get("next") ?? "";
		return next.startsWith("/") && !next.startsWith("//") ? next : "";
	}

	async function signup() {
		message = "";
		const displayName = signupName.trim() || signupUsername.trim();
		const signupHeaders: Record<string, string> = {};
		if (turnstileToken) signupHeaders["x-captcha-response"] = turnstileToken;
		if (signupInvite.trim()) signupHeaders["x-artirfs-invite-code"] = signupInvite.trim();
		const { error } = await client.signUp.email(
			{
				email: signupEmail,
				password: signupPassword,
				username: signupUsername,
				name: displayName,
				displayName
			},
			Object.keys(signupHeaders).length > 0 ? { headers: signupHeaders } : undefined
		);
		if (error) message = `signup: ${error.message ?? error.status}`;
		else {
			verifyEmail = signupEmail;
			message = "signed up — verification email sent (check spam too)";
			const { data } = await client.getSession();
			user = data?.user ?? null;
			if (user && nextPath()) await goto(nextPath(), { invalidateAll: true });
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
			await refreshPasswordStatus();
			if (user) await goto(nextPath() || "/", { invalidateAll: true });
		}
	}

	async function logout() {
		await client.signOut();
		user = null;
		message = "signed out";
		await goto("/", { invalidateAll: true });
	}

	async function changePassword() {
		message = "";
		const { error } = await client.changePassword({
			currentPassword,
			newPassword
		});
		if (error) message = `password change: ${error.message ?? error.status}`;
		else {
			message = "password changed";
			currentPassword = "";
			newPassword = "";
			needsPasswordUpgrade = false;
		}
	}
</script>

<svelte:head>
	{#if turnstileSiteKey}
		<script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>
	{/if}
</svelte:head>

<main>
	<h1>artirfs</h1>

	{#if user}
		<p>logged in as <strong>{user.email}</strong>{user.username ? ` (@${user.username})` : ""}</p>
		{#if !user.emailVerified}
			<p class="note">
				email not verified yet — <button class="link" onclick={resendVerification}>resend verification email</button>
			</p>
		{/if}
		{#if !user.twoFactorEnabled}
			<p class="note">2FA is off — it is required to open a vault. Enable it on the <a href="/vault">vault page</a>.</p>
		{:else}
			<p class="note">2FA enabled ✓ — logins ask for your authenticator code</p>
		{/if}
		{#if needsPasswordUpgrade}
			<p class="upgrade">
				your password was created with older security parameters — please change it below to upgrade the hash
			</p>
		{/if}
		<section class="box">
			<h2>change password</h2>
			<input bind:value={currentPassword} type="password" placeholder="current password" />
			<input bind:value={newPassword} type="password" placeholder="new password (min 14)" />
			{#if newPassword}
				<p class="note">strength: {newPasswordStrength.label}</p>
			{/if}
			<button onclick={changePassword} disabled={newPassword.length < 14}>change password</button>
		</section>
		<button onclick={logout}>sign out</button>
	{:else}
		<section class="box">
			<h2>sign in</h2>
			<input bind:value={loginEmail} type="email" placeholder="email" />
			<input bind:value={loginPassword} type="password" placeholder="password" />
			<button onclick={login}>sign in</button>
		</section>

		<section class="box">
			<h2>sign up</h2>
			<input bind:value={signupName} type="text" placeholder="your name" maxlength="60" />
			<input bind:value={signupUsername} type="text" placeholder="username" />
			<input bind:value={signupEmail} type="email" placeholder="email" />
			<input bind:value={signupInvite} type="text" placeholder="invite code (first circle, if needed)" />
			<input bind:value={signupPassword} type="password" placeholder="password (min 14)" />
			{#if signupPassword}
				<p class="note">strength: {signupStrength.label}</p>
			{/if}
			{#if turnstileSiteKey}
				<div id="artirfs-turnstile" data-sitekey={turnstileSiteKey}></div>
				{#if captchaStatus === "loading"}
					<p class="note">loading captcha…</p>
				{:else if captchaStatus === "error"}
					<p class="note">
						captcha didn't load — check your ad-blocker (allow artirfs.com and challenges.cloudflare.com), then
						<button class="link" onclick={retryCaptcha}>retry</button> or <a href="/auth">reload the page</a>
					</p>
				{:else if captchaStatus === "expired"}
					<p class="note">captcha expired — <button class="link" onclick={retryCaptcha}>solve again</button></p>
				{/if}
			{/if}
			<button
				onclick={signup}
				disabled={(turnstileSiteKey !== "" && !turnstileToken) || signupPassword.length < 14}>sign up</button
			>
		</section>
	{/if}

	{#if message}<p class="msg">{message}</p>{/if}
</main>

<style>
	main {
		max-width: 24rem;
		margin: 4rem auto;
		padding: 0 1rem;
		font-family: ui-sans-serif, system-ui, sans-serif;
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
	}
	h1 {
		margin: 0;
	}
	h2 {
		font-size: 1rem;
		margin: 0;
	}
	.box {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
		border: 1px solid #ddd;
		border-radius: 6px;
		padding: 0.75rem;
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
	button:disabled {
		background: #999;
		cursor: default;
	}
	button.link {
		background: none;
		color: #111;
		border: none;
		padding: 0;
		text-decoration: underline;
		cursor: pointer;
	}
	.msg {
		color: #b00;
	}
	.note {
		color: #777;
		font-size: 0.85rem;
		margin: 0;
	}
	.upgrade {
		color: #b26a00;
		font-size: 0.9rem;
		margin: 0;
		border: 1px solid #e8c48a;
		border-radius: 4px;
		padding: 0.5rem;
		background: #fff8ec;
	}
</style>
