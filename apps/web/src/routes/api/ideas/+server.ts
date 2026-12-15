import { randomBytes } from "node:crypto";
import { json } from "@sveltejs/kit";
import { getAuth } from "#lib/server/auth";
import { getDb, schema } from "@artirfs/db";
import { z } from "zod";

const ideaSchema = z.object({
	message: z.string().min(1).max(2000)
});

export const POST = async ({ request }) => {
	const auth = getAuth();
	const session = await auth.api.getSession({ headers: request.headers });
	if (!session) return json({ error: "not signed in" }, { status: 401 });
	if (!session.user.emailVerified) {
		return json({ error: "verify your email first" }, { status: 403 });
	}

	const parsed = ideaSchema.safeParse(await request.json().catch(() => null));
	if (!parsed.success) return json({ error: "invalid body" }, { status: 400 });

	const db = getDb();
	await db.insert(schema.idea).values({
		id: randomBytes(12).toString("hex"),
		userId: session.user.id,
		message: parsed.data.message.trim(),
		createdAt: new Date()
	});

	return json({ ok: true });
};
