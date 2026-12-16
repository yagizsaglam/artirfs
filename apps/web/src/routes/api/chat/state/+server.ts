import { eq } from "drizzle-orm";
import { json } from "@sveltejs/kit";
import { randomBytes } from "node:crypto";
import { getAuth } from "#lib/server/auth";
import { getDb, schema } from "@artirfs/db";
import { z } from "zod";
import { checkRateLimit, rateLimitKey } from "#lib/server/rate-limit";
import { logSecurityEvent } from "#lib/server/security";

const stateSchema = z.object({
	ciphertext: z.string().min(16).max(4_000_000)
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
	const existing = await db.query.chatState.findFirst({
		where: eq(schema.chatState.userId, session.user.id)
	});
	if (!existing) return json({ exists: false });
	return json({ exists: true, ciphertext: existing.ciphertext, updatedAt: existing.updatedAt });
};

export const PUT = async ({ request }) => {
	const session = await signedIn(request);
	if (!session) return json({ error: "not signed in" }, { status: 401 });
	const limit = checkRateLimit(rateLimitKey("chat-state", session.user.id), 120, 60_000);
	if (!limit.ok) {
		await logSecurityEvent({
			type: "rate_limited",
			severity: "low",
			userId: session.user.id,
			path: "/api/chat/state",
			headers: request.headers,
			detail: "chat state write rate limit exceeded"
		});
		return json({ error: "too many saves — wait a moment" }, { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } });
	}

	const parsed = stateSchema.safeParse(await request.json().catch(() => null));
	if (!parsed.success) return json({ error: "invalid body" }, { status: 400 });

	const db = getDb();
	const existing = await db.query.chatState.findFirst({
		where: eq(schema.chatState.userId, session.user.id)
	});
	const now = new Date();
	if (existing) {
		await db
			.update(schema.chatState)
			.set({ ciphertext: parsed.data.ciphertext, updatedAt: now })
			.where(eq(schema.chatState.userId, session.user.id));
	} else {
		await db.insert(schema.chatState).values({
			id: randomBytes(8).toString("hex"),
			userId: session.user.id,
			ciphertext: parsed.data.ciphertext,
			updatedAt: now
		});
	}
	return json({ ok: true });
};

export const DELETE = async ({ request }) => {
	const session = await signedIn(request);
	if (!session) return json({ error: "not signed in" }, { status: 401 });
	const limit = checkRateLimit(rateLimitKey("chat-state-delete", session.user.id), 20, 60_000);
	if (!limit.ok) {
		return json({ error: "too many deletes — wait a moment" }, { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } });
	}

	const db = getDb();
	await db.delete(schema.chatState).where(eq(schema.chatState.userId, session.user.id));
	return json({ ok: true });
};
