import { and, desc, eq } from "drizzle-orm";
import { json } from "@sveltejs/kit";
import { randomBytes } from "node:crypto";
import { getAuth } from "#lib/server/auth";
import { getDb } from "@artirfs/db";
import { schema } from "@artirfs/db";
import { z } from "zod";

const createSchema = z.object({
	wrappedKey: z.string().min(32).max(4096),
	salt: z.string().min(8).max(64)
});

export const GET = async ({ request }) => {
	const auth = getAuth();
	const session = await auth.api.getSession({ headers: request.headers });
	if (!session) return json({ error: "not signed in" }, { status: 401 });

	const db = getDb();
	const existing = await db.query.vault.findFirst({
		where: eq(schema.vault.userId, session.user.id)
	});

	if (!existing) return json({ exists: false });
	return json({
		exists: true,
		salt: existing.salt,
		wrappedKey: existing.wrappedKey,
		createdAt: existing.createdAt
	});
};

export const POST = async ({ request }) => {
	const auth = getAuth();
	const session = await auth.api.getSession({ headers: request.headers });
	if (!session) return json({ error: "not signed in" }, { status: 401 });
	if (!(session.user as unknown as { twoFactorEnabled?: boolean }).twoFactorEnabled) {
		return json({ error: "2FA is required before creating a vault (R31)" }, { status: 403 });
	}

	const parsed = createSchema.safeParse(await request.json().catch(() => null));
	if (!parsed.success) return json({ error: "invalid body" }, { status: 400 });

	const db = getDb();
	const existing = await db.query.vault.findFirst({
		where: eq(schema.vault.userId, session.user.id)
	});
	if (existing) return json({ error: "vault already exists" }, { status: 409 });

	const now = new Date();
	await db.insert(schema.vault).values({
		id: randomBytes(8).toString("hex"),
		userId: session.user.id,
		wrappedKey: parsed.data.wrappedKey,
		salt: parsed.data.salt,
		createdAt: now,
		updatedAt: now
	});

	return json({ ok: true });
};
