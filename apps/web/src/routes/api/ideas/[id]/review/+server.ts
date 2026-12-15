import { eq } from "drizzle-orm";
import { json } from "@sveltejs/kit";
import { getAuth } from "#lib/server/auth";
import { getDb, schema } from "@artirfs/db";

export const POST = async ({ request, params }) => {
	const auth = getAuth();
	const session = await auth.api.getSession({ headers: request.headers });
	if (!session || session.user.role !== "teacher") {
		return json({ error: "teacher only" }, { status: 403 });
	}

	const db = getDb();
	const existing = await db.query.idea.findFirst({ where: eq(schema.idea.id, params.id) });
	if (!existing) return json({ error: "not found" }, { status: 404 });

	await db
		.update(schema.idea)
		.set({ reviewedAt: new Date() })
		.where(eq(schema.idea.id, params.id));

	return json({ ok: true });
};
