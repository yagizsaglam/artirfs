import { randomBytes } from "node:crypto";
import { desc, eq } from "drizzle-orm";
import { json } from "@sveltejs/kit";
import { getAuth } from "#lib/server/auth";
import { getDb, schema } from "@artirfs/db";
import { z } from "zod";
import { logSecurityEvent } from "#lib/server/security";
import { checkRateLimit, rateLimitKey } from "#lib/server/rate-limit";

const ideaSchema = z.object({
	message: z
		.string()
		.min(1)
		.max(2000)
		.refine((value) => !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value), "invalid control characters")
});

async function teacherSession(request: Request) {
	const auth = getAuth();
	const session = await auth.api.getSession({ headers: request.headers });
	if (!session) return null;
	if (session.user.role !== "teacher") return null;
	return session;
}

export const GET = async ({ request }) => {
	const teacher = await teacherSession(request);
	if (!teacher) return json({ error: "teacher only" }, { status: 403 });

	const db = getDb();
	const rows = await db
		.select({
			id: schema.idea.id,
			message: schema.idea.message,
			createdAt: schema.idea.createdAt,
			reviewedAt: schema.idea.reviewedAt,
			username: schema.user.username,
			displayName: schema.user.displayName
		})
		.from(schema.idea)
		.innerJoin(schema.user, eq(schema.idea.userId, schema.user.id))
		.orderBy(desc(schema.idea.createdAt))
		.limit(200);

	return json(rows);
};

export const POST = async ({ request }) => {
	const auth = getAuth();
	const session = await auth.api.getSession({ headers: request.headers });
	if (!session) return json({ error: "not signed in" }, { status: 401 });
	if (!session.user.emailVerified) {
		return json({ error: "verify your email first" }, { status: 403 });
	}

	const limit = checkRateLimit(rateLimitKey("ideas-post", session.user.id), 20, 3_600_000);
	if (!limit.ok) {
		await logSecurityEvent({
			type: "rate_limited",
			severity: "medium",
			userId: session.user.id,
			path: "/api/ideas",
			headers: request.headers,
			detail: "ideas rate limit exceeded"
		});
		return json({ error: "too many ideas — wait a bit" }, { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } });
	}
	const parsed = ideaSchema.safeParse(await request.json().catch(() => null));
	if (!parsed.success) return json({ error: "invalid body" }, { status: 400 });
	if (parsed.data.message.includes("```")) {
		await logSecurityEvent({
			type: "code_blocked",
			severity: "medium",
			userId: session.user.id,
			path: "/api/ideas",
			headers: request.headers,
			detail: "code fence rejected in idea"
		});
		return json({ error: "plain words only — no code blocks" }, { status: 400 });
	}

	const db = getDb();
	await db.insert(schema.idea).values({
		id: randomBytes(12).toString("hex"),
		userId: session.user.id,
		message: parsed.data.message.trim(),
		createdAt: new Date()
	});

	return json({ ok: true });
};
