import { eq } from "drizzle-orm";
import { json } from "@sveltejs/kit";
import { randomBytes } from "node:crypto";
import { getAuth } from "#lib/server/auth";
import { getDb, schema } from "@artirfs/db";
import { z } from "zod";
import { checkRateLimit, rateLimitKey } from "#lib/server/rate-limit";
import { logSecurityEvent } from "#lib/server/security";

const keySchema = z.object({
	wrappedKey: z.string().min(32).max(4096),
	salt: z.string().min(8).max(128)
});

async function signedIn(request: Request) {
	const auth = getAuth();
	const session = await auth.api.getSession({ headers: request.headers });
	if (!session) return null;
	return session;
}

export const GET = async ({ request }) => {
	const session = await signedIn(request);
	if (!session) return json({ error: "not signed in" }, { status: 401 });

	const db = getDb();
	const existing = await db.query.chatKey.findFirst({
		where: eq(schema.chatKey.userId, session.user.id)
	});
	if (!existing) return json({ exists: false });
	return json({ exists: true, salt: existing.salt, wrappedKey: existing.wrappedKey });
};

export const POST = async ({ request }) => {
	const session = await signedIn(request);
	if (!session) return json({ error: "not signed in" }, { status: 401 });
	const limit = checkRateLimit(rateLimitKey("chat-key", session.user.id), 10, 3_600_000);
	if (!limit.ok) {
		await logSecurityEvent({
			type: "rate_limited",
			severity: "low",
			userId: session.user.id,
			path: "/api/chat/key",
			headers: request.headers,
			detail: "chat key creation rate limit exceeded"
		});
		return json({ error: "too many key attempts — wait a bit" }, { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } });
	}

	const parsed = keySchema.safeParse(await request.json().catch(() => null));
	if (!parsed.success) return json({ error: "invalid body" }, { status: 400 });

	const db = getDb();
	const existing = await db.query.chatKey.findFirst({
		where: eq(schema.chatKey.userId, session.user.id)
	});
	if (existing) return json({ error: "chat key already exists" }, { status: 409 });

	const now = new Date();
	await db.insert(schema.chatKey).values({
		id: randomBytes(8).toString("hex"),
		userId: session.user.id,
		wrappedKey: parsed.data.wrappedKey,
		salt: parsed.data.salt,
		createdAt: now,
		updatedAt: now
	});
	return json({ ok: true });
};
