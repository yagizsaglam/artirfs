import { desc, eq } from "drizzle-orm";
import { json } from "@sveltejs/kit";
import { randomBytes } from "node:crypto";
import { getAuth } from "#lib/server/auth";
import { getDb } from "@artirfs/db";
import { schema } from "@artirfs/db";
import { z } from "zod";

const entrySchema = z.object({
	ciphertext: z.string().min(16).max(32768)
});

async function getVaultOrNull(
	request: Request
): Promise<{ db: ReturnType<typeof getDb>; vaultRow: typeof schema.vault.$inferSelect } | Response> {
	const auth = getAuth();
	const session = await auth.api.getSession({ headers: request.headers });
	if (!session) return json({ error: "not signed in" }, { status: 401 });
	const db = getDb();
	const vaultRow = await db.query.vault.findFirst({
		where: eq(schema.vault.userId, session.user.id)
	});
	if (!vaultRow) return json({ error: "no vault" }, { status: 404 });
	return { db, vaultRow };
}

export const GET = async ({ request }) => {
	const res = await getVaultOrNull(request);
	if (res instanceof Response) return res;
	const entries = await res.db.query.vaultEntry.findMany({
		where: eq(schema.vaultEntry.vaultId, res.vaultRow.id),
		orderBy: desc(schema.vaultEntry.updatedAt)
	});
	return json({
		entries: entries.map((e) => ({ id: e.id, ciphertext: e.ciphertext, updatedAt: e.updatedAt }))
	});
};

export const POST = async ({ request }) => {
	const res = await getVaultOrNull(request);
	if (res instanceof Response) return res;
	const parsed = entrySchema.safeParse(await request.json().catch(() => null));
	if (!parsed.success) return json({ error: "invalid body" }, { status: 400 });
	const now = new Date();
	await res.db.insert(schema.vaultEntry).values({
		id: randomBytes(8).toString("hex"),
		vaultId: res.vaultRow.id,
		ciphertext: parsed.data.ciphertext,
		createdAt: now,
		updatedAt: now
	});
	return json({ ok: true });
};
