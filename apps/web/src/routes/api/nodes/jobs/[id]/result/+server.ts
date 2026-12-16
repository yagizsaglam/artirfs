import { and, eq } from "drizzle-orm";
import { json } from "@sveltejs/kit";
import { getDb, schema } from "@artirfs/db";
import { resultMessage, verifyNodeRequest } from "#lib/server/nodes";
import { z } from "zod";

const resultSchema = z.object({
	result: z.string().max(2_000_000)
});

export const POST = async ({ request, params }) => {
	const body = await request.json().catch(() => null);
	const parsed = resultSchema.safeParse(body);
	if (!parsed.success) return json({ error: "invalid body" }, { status: 400 });

	const auth = await verifyNodeRequest(request, (node, timestamp) =>
		resultMessage(node, params.id, parsed.data.result, timestamp)
	);
	if ("error" in auth) return json({ error: auth.error }, { status: auth.status });

	const db = getDb();
	const job = await db.query.nodeJob.findFirst({ where: eq(schema.nodeJob.id, params.id) });
	if (!job) return json({ error: "job not found" }, { status: 404 });
	if (job.status === "done") return json({ ok: true, alreadyDone: true });
	if (job.status !== "claimed" || job.claimedBy !== auth.node.name) {
		return json({ error: "job is not claimed by this node" }, { status: 409 });
	}

	const now = new Date();
	await db
		.update(schema.nodeJob)
		.set({
			status: "done",
			result: parsed.data.result,
			signature: request.headers.get("x-artirfs-sig") ?? "",
			completedAt: now,
			updatedAt: now
		})
		.where(and(eq(schema.nodeJob.id, params.id), eq(schema.nodeJob.claimedBy, auth.node.name)));

	return json({ ok: true, id: params.id, node: auth.node.name });
};
