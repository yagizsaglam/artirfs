import { and, eq } from "drizzle-orm";
import { json } from "@sveltejs/kit";
import { getAuth } from "#lib/server/auth";
import { getDb } from "@artirfs/db";
import { schema } from "@artirfs/db";
import { z } from "zod";

const updateSchema = z.object({
	ciphertext: z.string().min(16).max(32768)
});

async function getEntryOrNull(
	request: Request,
	entryId: string
): Promise<{ db: ReturnType<typeof getDb>; entry: typeof schema.vaultEntry.$inferSelect } | Response> {
	const auth = getAuth();
	const session = await auth.api.getSession({ headers: request.headers });
	if (!session) return json({ error: "not signed in" }, { status: 401 });
	const db = getDb();
	const vaultRow = await db.query.vault.findFirst({
		where: eq(schema.vault.userId, session.user.id)
	});
	if (!vaultRow) return json({ error: "no vault" }, { status: 404 });
	const entry = await db.query.vaultEntry.findFirst({
		where: and(eq(schema.vaultEntry.id, entryId), eq(schema.vaultEntry.vaultId, vaultRow.id))
	});
	if (!entry) return json({ error: "not found" }, { status: 404 });
	return { db, entry };
}

export const PUT = async ({ request, params }) => {
	const res = await getEntryOrNull(request, params.id);
	if (res instanceof Response) return res;
	const parsed = updateSchema.safeParse(await request.json().catch(() => null));
	if (!parsed.success) return json({ error: "invalid body" }, { status: 400 });
	await res.db
		.update(schema.vaultEntry)
		.set({ ciphertext: parsed.data.ciphertext, updatedAt: new Date() })
		.where(eq(schema.vaultEntry.id, res.entry.id));
	return json({ ok: true });
};

export const DELETE = async ({ request, params }) => {
	const res = await getEntryOrNull(request, params.id);
	if (res instanceof Response) return res;
	await res.db.delete(schema.vaultEntry).where(eq(schema.vaultEntry.id, res.entry.id));
	return json({ ok: true });
};
