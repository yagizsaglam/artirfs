import { randomBytes } from "node:crypto";
import { desc, eq } from "drizzle-orm";
import { json } from "@sveltejs/kit";
import { getAuth } from "#lib/server/auth";
import { getDb, schema } from "@artirfs/db";
import { z } from "zod";
import { logSecurityEvent } from "#lib/server/security";
import { checkRateLimit, rateLimitKey } from "#lib/server/rate-limit";

const ROOM = "first-circle";

const messageSchema = z.object({
	content: z.string().trim().min(1).max(2000)
});

async function signedIn(request: Request) {
	const auth = getAuth();
	const session = await auth.api.getSession({ headers: request.headers });
	return session;
}

export const GET = async ({ request, url }) => {
	const session = await signedIn(request);
	if (!session) return json({ error: "not signed in" }, { status: 401 });
	const db = getDb();
	const rows = await db
		.select({
			id: schema.circleMessage.id,
			content: schema.circleMessage.content,
			createdAt: schema.circleMessage.createdAt,
			userId: schema.circleMessage.userId,
			username: schema.user.username,
			displayName: schema.user.displayName,
			userName: schema.user.name
		})
		.from(schema.circleMessage)
		.innerJoin(schema.user, eq(schema.circleMessage.userId, schema.user.id))
		.where(eq(schema.circleMessage.room, ROOM))
		.orderBy(desc(schema.circleMessage.createdAt))
		.limit(200);

	const parsedAfter = url.searchParams.get("after");
	const after = parsedAfter ? Number(parsedAfter) : null;
	const ordered = [...rows].reverse();
	const messages = after ? ordered.filter((r) => new Date(r.createdAt).getTime() > after) : ordered;
	return json({
		room: ROOM,
		messages: messages.map((m) => ({
			...m,
			mine: m.userId === session.user.id,
			name: m.displayName || m.username || m.userName || "friend"
		}))
	});
};

export const POST = async ({ request }) => {
	const session = await signedIn(request);
	if (!session) return json({ error: "not signed in" }, { status: 401 });
	if (!session.user.emailVerified) {
		return json({ error: "verify your email first" }, { status: 403 });
	}
	const limit = checkRateLimit(rateLimitKey("circle-post", session.user.id), 20, 60_000);
	if (!limit.ok) {
		await logSecurityEvent({
			type: "rate_limited",
			severity: "medium",
			userId: session.user.id,
			path: "/api/circle/messages",
			headers: request.headers,
			detail: "circle message rate limit exceeded"
		});
		return json({ error: "too many messages — wait a moment" }, { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } });
	}
	const parsed = messageSchema.safeParse(await request.json().catch(() => null));
	if (!parsed.success) return json({ error: "invalid body" }, { status: 400 });
	if (parsed.data.content.includes("```")) {
		await logSecurityEvent({
			type: "code_blocked",
			severity: "medium",
			userId: session.user.id,
			path: "/api/circle/messages",
			headers: request.headers,
			detail: "code fence rejected in first-circle message"
		});
		return json({ error: "plain text only — code blocks are off at level 0" }, { status: 400 });
	}
	const now = new Date();
	const id = randomBytes(12).toString("hex");
	const db = getDb();
	await db.insert(schema.circleMessage).values({
		id,
		room: ROOM,
		userId: session.user.id,
		content: parsed.data.content,
		createdAt: now
	});
	return json({ id, createdAt: now }, { status: 201 });
};
