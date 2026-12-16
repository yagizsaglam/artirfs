import { eq } from "drizzle-orm";
import { json } from "@sveltejs/kit";
import { getDb, schema } from "@artirfs/db";
import { isAdminRequest } from "#lib/server/nodes";

export const GET = async ({ request, params }) => {
	if (!(await isAdminRequest(request))) return json({ error: "admin or teacher only" }, { status: 403 });
	const db = getDb();
	const job = await db.query.nodeJob.findFirst({ where: eq(schema.nodeJob.id, params.id) });
	if (!job) return json({ error: "not found" }, { status: 404 });
	let payload: unknown = {};
	try {
		payload = JSON.parse(job.payload);
	} catch {
		payload = job.payload;
	}
	return json({ ...job, payload });
};
