import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { getDb } from "@artirfs/db";
import * as schema from "@artirfs/db/schema";
import argon2 from "argon2";
import { z } from "zod";

const envSchema = z.object({
	BETTER_AUTH_SECRET: z.string().min(20),
	ARTIRFS_DB_URL: z.string().optional()
});

let _env: z.infer<typeof envSchema> | null = null;

export function getEnv(): z.infer<typeof envSchema> {
	if (!_env) _env = envSchema.parse(process.env);
	return _env;
}

export function createAuth() {
	return betterAuth({
	secret: getEnv().BETTER_AUTH_SECRET,
	database: drizzleAdapter(getDb(), {
		provider: "sqlite",
		schema
	}),
	emailAndPassword: {
		enabled: true,
		minPasswordLength: 10,
		password: {
			hash: (password) =>
				argon2.hash(password, {
					type: argon2.argon2id,
					memoryCost: 65536,
					timeCost: 3,
					parallelism: 1
				}),
			verify: ({ hash, password }) => argon2.verify(hash, password)
		}
	},
	emailVerification: {
		sendVerificationEmail: async ({ user, url }) => {
			console.log(`[artirfs] verification for ${user.email}: ${url}`);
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
