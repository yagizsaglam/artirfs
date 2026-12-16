import { desc } from "drizzle-orm";
import { json } from "@sveltejs/kit";
import { getDb, schema } from "@artirfs/db";
import { isAdminRequest } from "#lib/server/nodes";

export const GET = async ({ request }) => {
	if (!(await isAdminRequest(request))) return json({ error: "teacher or admin only" }, { status: 403 });
	const db = getDb();
	const events = await db.query.securityEvent.findMany({
		orderBy: desc(schema.securityEvent.createdAt),
		limit: 200
	});
	return json({ events }, { headers: { "Cache-Control": "no-store" } });
};
