import { json } from "@sveltejs/kit";
import { eq } from "drizzle-orm";
import { getAuth } from "#lib/server/auth";
import { getDb, schema } from "@artirfs/db";

export const GET = async ({ request }) => {
	const auth = getAuth();
	const session = await auth.api.getSession({ headers: request.headers });
	if (!session) return json({ error: "not signed in" }, { status: 401 });

	const db = getDb();
	const accounts = await db
		.select()
		.from(schema.account)
		.where(eq(schema.account.userId, session.user.id));

	const credential = accounts.find((a) => a.providerId === "credential" && a.password);
	if (!credential) return json({ needsUpgrade: false, hasPassword: false });

	const hash = credential.password ?? "";
	const needsUpgrade = hash.startsWith("$argon2id$") && !hash.startsWith("$argon2id$v=19$m=131072");

	return json({ needsUpgrade, hasPassword: true });
};
