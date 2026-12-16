import { timingSafeEqual } from "node:crypto";
import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import type { BetterAuthPlugin } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { getDb } from "@artirfs/db";
import * as schema from "@artirfs/db/schema";
import { captcha, haveIBeenPwned, twoFactor } from "better-auth/plugins";
import argon2 from "argon2";
import { z } from "zod";
import { logSecurityEvent } from "#lib/server/security";

const envSchema = z.object({
	BETTER_AUTH_SECRET: z.string().min(20),
	BETTER_AUTH_URL: z.string().url().optional(),
	TURNSTILE_SECRET_KEY: z.string().optional(),
	RESEND_API_KEY: z.string().optional(),
	ARTIRFS_DB_URL: z.string().optional()
});

let _env: z.infer<typeof envSchema> | null = null;

export function getEnv(): z.infer<typeof envSchema> {
	if (!_env) _env = envSchema.parse(process.env);
	return _env;
}

function buildPlugins(): BetterAuthPlugin[] {
	const env = getEnv();
	const plugins: BetterAuthPlugin[] = [twoFactor({ skipVerificationOnEnable: false }), haveIBeenPwned() as BetterAuthPlugin];

	if (env.TURNSTILE_SECRET_KEY) {
		plugins.push(
			captcha({
				provider: "cloudflare-turnstile",
				secretKey: env.TURNSTILE_SECRET_KEY
			}) as BetterAuthPlugin
		);
	}

	return plugins;
}

export function createAuth() {
	return betterAuth({
		secret: getEnv().BETTER_AUTH_SECRET,
		baseURL: getEnv().BETTER_AUTH_URL,
		plugins: buildPlugins(),
		hooks: {
			before: async (ctx) => {
				const previewCode = process.env.ARTIRFS_PREVIEW_CODE;
				if (!previewCode) return;
				const hookCtx = ctx as unknown as { path?: string; headers?: HeadersInit };
				if (hookCtx.path !== "/sign-up/email") return;
				const headers = new Headers(hookCtx.headers);
				const provided = headers.get("x-artirfs-invite-code") ?? "";
				const expected = Buffer.from(previewCode);
				const got = Buffer.from(provided);
				const ok = got.length === expected.length && timingSafeEqual(got, expected);
				if (!ok) {
					await logSecurityEvent({
						type: "invite_denied",
						severity: "medium",
						path: "/api/auth/sign-up/email",
						headers,
						detail: provided ? "wrong first-circle invite code" : "missing first-circle invite code"
					});
					throw new APIError("BAD_REQUEST", {
						message: "first-circle invite code required — ask the creator for access"
					});
				}
			}
		},
		database: drizzleAdapter(getDb(), {
			provider: "sqlite",
			schema
		}),
		rateLimit: {
			enabled: true,
			window: 60,
			max: 10,
			customRules: {
				"/sign-in/email": { window: 60, max: 5 },
				"/sign-up/email": { window: 3600, max: 10 },
				"/two-factor/*": { window: 60, max: 10 }
			}
		},
		advanced: {
			ipAddress: {
				ipAddressHeaders: ["x-forwarded-for", "cf-connecting-ip"],
				trustedProxies: ["127.0.0.1", "::1"]
			}
		},
		emailAndPassword: {
			enabled: true,
			minPasswordLength: 14,
			password: {
				hash: (password) =>
					argon2.hash(password, {
						type: argon2.argon2id,
						memoryCost: 131072,
						timeCost: 4,
						parallelism: 1
					}),
				verify: ({ hash, password }) => argon2.verify(hash, password)
			}
		},
		emailVerification: {
			sendOnSignUp: true,
			requireEmailVerification: true,
			sendVerificationEmail: async ({ user, url }) => {
				const key = getEnv().RESEND_API_KEY;
				if (!key) {
					console.log(`[artirfs] verification for ${user.email}: ${url}`);
					return;
				}
				try {
					const res = await fetch("https://api.resend.com/emails", {
						method: "POST",
						headers: {
							Authorization: `Bearer ${key}`,
							"Content-Type": "application/json"
						},
						body: JSON.stringify({
							from: "artirfs <no-reply@artirfs.com>",
							to: user.email,
							subject: "Verify your artirfs account",
							text: `Welcome to artirfs. Verify your email: ${url}`
						})
					});
					if (!res.ok) {
						console.error(`[artirfs] verification email failed for ${user.email}: http ${res.status} ${(await res.text()).slice(0, 300)}`);
					}
				} catch (err) {
					console.error(`[artirfs] verification email error for ${user.email}: ${err}`);
				}
			},
			autoSignInAfterVerification: true
		},
		user: {
			additionalFields: {
				username: {
					type: "string",
					required: false,
					unique: true,
					input: true
				},
				displayName: {
					type: "string",
					required: false,
					input: true
				},
				role: {
					type: "string",
					required: false,
					defaultValue: "user",
					input: false
				},
				trustPoints: {
					type: "number",
					required: false,
					defaultValue: 0,
					input: false
				},
				invitedBy: {
					type: "string",
					required: false,
					input: false
				}
			}
		},
		session: {
			expiresIn: 60 * 60 * 24 * 7
		}
	});
}

export type Auth = ReturnType<typeof createAuth>;

let instance: Auth | null = null;

export function getAuth(): Auth {
	if (!instance) instance = createAuth();
	return instance;
}
