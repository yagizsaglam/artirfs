import { eq } from "drizzle-orm";
import { json } from "@sveltejs/kit";
import { getAuth } from "#lib/server/auth";
import { getDb, schema } from "@artirfs/db";
import { z } from "zod";
import { logSecurityEvent } from "#lib/server/security";
import { checkRateLimit, rateLimitKey } from "#lib/server/rate-limit";

const patchSchema = z.object({
	displayName: z
		.string()
		.trim()
		.min(1, "name is required")
		.max(80, "name is too long")
		.regex(/^[^\u0000-\u001f\u007f]+$/, "name has invalid characters")
});

async function sessionUser(request: Request) {
	const session = await getAuth().api.getSession({ headers: request.headers });
	if (!session) return null;
	const db = getDb();
	const user = await db.query.user.findFirst({ where: eq(schema.user.id, session.user.id) });
	return user ?? null;
}

function publicProfile(user: typeof schema.user.$inferSelect) {
	return {
		displayName: user.displayName ?? user.name ?? "",
		username: user.username ?? null,
		userCode: user.username ? `@${user.username}` : user.id,
		trustPoints: user.trustPoints,
		role: user.role,
		emailVerified: user.emailVerified
	};
}

export const GET = async ({ request }) => {
	const user = await sessionUser(request);
	if (!user) return json({ error: "not signed in" }, { status: 401 });
	return json(publicProfile(user));
};

export const PATCH = async ({ request }) => {
	const user = await sessionUser(request);
	if (!user) return json({ error: "not signed in" }, { status: 401 });
	const limit = checkRateLimit(rateLimitKey("profile-patch", user.id), 30, 60_000);
	if (!limit.ok) {
		await logSecurityEvent({
			type: "rate_limited",
			severity: "low",
			userId: user.id,
			path: "/api/profile",
			headers: request.headers,
			detail: "profile update rate limit exceeded"
		});
		return json({ error: "too many updates — wait a moment" }, { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } });
	}
	const parsed = patchSchema.safeParse(await request.json().catch(() => null));
	if (!parsed.success) {
		return json({ error: parsed.error.issues[0]?.message ?? "invalid body" }, { status: 400 });
	}
	const db = getDb();
	const now = new Date();
	await db
		.update(schema.user)
		.set({ displayName: parsed.data.displayName, updatedAt: now })
		.where(eq(schema.user.id, user.id));
	const updated = await db.query.user.findFirst({ where: eq(schema.user.id, user.id) });
	return json(publicProfile(updated ?? { ...user, displayName: parsed.data.displayName }));
};
