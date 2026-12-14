import { randomBytes } from "node:crypto";
import { desc, eq } from "drizzle-orm";
import { getDb } from "@artirfs/db";
import * as schema from "@artirfs/db/schema";

const email = process.argv[2];
if (!email) {
	console.error("usage: node scripts/create-invite.ts <email>");
	process.exit(1);
}

const db = getDb();
const firstUser = await db.query.user.findFirst({ orderBy: desc(schema.user.createdAt) });
if (!firstUser) {
	console.error("no users exist yet - create the first account first");
	process.exit(1);
}

const code = randomBytes(6).toString("hex");
await db.insert(schema.invite).values({
	id: randomBytes(8).toString("hex"),
	email: email.toLowerCase(),
	code,
	createdBy: firstUser.id,
	createdAt: new Date(),
	expiresAt: new Date(Date.now() + 7 * 864e5)
});

console.log(`invite for ${email}: code=${code} (valid 7 days)`);
