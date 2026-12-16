import { randomBytes } from "node:crypto";
import { desc } from "drizzle-orm";
import { json } from "@sveltejs/kit";
import { getDb, schema } from "@artirfs/db";
import { isAdminRequest, readLedgerNodes } from "#lib/server/nodes";
import { z } from "zod";

const JOB_KINDS = ["ping", "echo", "hash", "detector.judge", "mind.reflect"] as const;

const createJobSchema = z.object({
	kind: z.enum(JOB_KINDS),
	payload: z.record(z.string(), z.unknown()).default({})
});

export const GET = async ({ request }) => {
	if (!(await isAdminRequest(request))) return json({ error: "admin only" }, { status: 403 });
	const db = getDb();
	const rows = await db.select().from(schema.nodeJob).orderBy(desc(schema.nodeJob.createdAt)).limit(50);
	return json({
		jobs: rows.map((j) => {
			let payload: unknown = {};
			try {
				payload = JSON.parse(j.payload);
			} catch {
				payload = j.payload;
			}
			return { ...j, payload };
		}),
		nodes: readLedgerNodes()
	});
};

export const POST = async ({ request }) => {
	if (!(await isAdminRequest(request))) return json({ error: "admin or teacher only" }, { status: 403 });
	const parsed = createJobSchema.safeParse(await request.json().catch(() => null));
	if (!parsed.success) return json({ error: "invalid body", details: parsed.error.issues }, { status: 400 });
	const now = new Date();
	const id = randomBytes(10).toString("hex");
	const db = getDb();
	await db.insert(schema.nodeJob).values({
		id,
		kind: parsed.data.kind,
		payload: JSON.stringify(parsed.data.payload),
		status: "pending",
		createdAt: now,
		updatedAt: now
	});
	return json({ id, kind: parsed.data.kind, status: "pending" }, { status: 201 });
};
