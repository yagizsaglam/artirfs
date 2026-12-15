import { desc, eq } from "drizzle-orm";
import { json } from "@sveltejs/kit";
import { getDb, schema } from "@artirfs/db";

export const GET = async ({ params }) => {
	const db = getDb();
	const rows = await db
		.select({
			id: schema.artifact.id,
			sha256: schema.artifact.sha256,
			kind: schema.artifact.kind,
			mime: schema.artifact.mime,
			size: schema.artifact.size,
			claimedOrigin: schema.artifact.claimedOrigin,
			ledgerSeq: schema.artifact.ledgerSeq,
			createdAt: schema.artifact.createdAt,
			username: schema.user.username,
			displayName: schema.user.displayName
		})
		.from(schema.artifact)
		.innerJoin(schema.user, eq(schema.artifact.uploaderId, schema.user.id))
		.where(eq(schema.artifact.id, params.id))
		.limit(1);

	if (rows.length === 0) return json({ error: "not found" }, { status: 404 });

	const verdicts = await db
		.select()
		.from(schema.artifactVerdict)
		.where(eq(schema.artifactVerdict.artifactId, params.id))
		.orderBy(desc(schema.artifactVerdict.createdAt));

	return json({ ...rows[0], verdicts });
};
