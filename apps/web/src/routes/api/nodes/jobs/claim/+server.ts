import { and, asc, eq } from "drizzle-orm";
import { json } from "@sveltejs/kit";
import { getDb, schema } from "@artirfs/db";
import { claimMessage, verifyNodeRequest } from "#lib/server/nodes";

export const POST = async ({ request }) => {
	const auth = await verifyNodeRequest(request, (node, timestamp) => claimMessage(node, timestamp));
	if ("error" in auth) return json({ error: auth.error }, { status: auth.status });
	if (!auth.node.capabilities.includes("compute")) {
		return json({ error: "this node is not registered for compute" }, { status: 403 });
	}

	const db = getDb();
	const row = await db.query.nodeJob.findFirst({
		where: eq(schema.nodeJob.status, "pending"),
		orderBy: asc(schema.nodeJob.createdAt)
	});
	if (!row) return json({ job: null });

	const now = new Date();
	const updated = await db
		.update(schema.nodeJob)
		.set({ status: "claimed", claimedBy: auth.node.name, claimedAt: now, updatedAt: now })
		.where(and(eq(schema.nodeJob.id, row.id), eq(schema.nodeJob.status, "pending")));
	const changes = (updated as unknown as { changes?: number })?.changes ?? 1;
	if (changes === 0) return json({ job: null });

	let payload: unknown = {};
	try {
		payload = JSON.parse(row.payload);
	} catch {
		payload = row.payload;
	}
	return json({ job: { id: row.id, kind: row.kind, payload } });
};
