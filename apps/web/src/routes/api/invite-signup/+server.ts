import { and, eq, isNull } from "drizzle-orm";
import { json, error } from "@sveltejs/kit";
import { z } from "zod";
import { getAuth, getEnv } from "#lib/server/auth";
import { getDb } from "@artirfs/db";
import * as schema from "@artirfs/db/schema";

const bodySchema = z.object({
	email: z.string().email(),
	password: z.string().min(10),
	name: z.string().min(1).max(64),
	username: z.string().min(2).max(32).regex(/^[a-zA-Z0-9_]+$/),
	inviteCode: z.string().min(6)
});

export const POST = async ({ request }) => {
	const parsed = bodySchema.safeParse(await request.json().catch(() => null));
	if (!parsed.success) return json({ error: "invalid body" }, { status: 400 });

	const { email, password, name, username, inviteCode } = parsed.data;
	const db = getDb();

	const invite = await db.query.invite.findFirst({
		where: and(eq(schema.invite.code, inviteCode), isNull(schema.invite.usedBy))
	});

	if (!invite || (invite.expiresAt && invite.expiresAt < new Date())) {
		return json({ error: "invalid or expired invite code" }, { status: 401 });
	}
	if (invite.email.toLowerCase() !== email.toLowerCase()) {
		return json({ error: "invite code does not match this email" }, { status: 401 });
	}

	const auth = getAuth();
	const headers = new Headers(request.headers);
	headers.set("x-artirfs-signup-secret", getEnv().ARTIRFS_INVITE_SIGNUP_SECRET);
	const result = await auth.api.signUpEmail({
		body: { email, password, name, username } as never,
		headers
	});

	if (!result?.user) {
		return json({ error: "signup failed" }, { status: 400 });
	}

	await db
		.update(schema.invite)
		.set({ usedBy: result.user.id })
		.where(eq(schema.invite.id, invite.id));
	await db
		.update(schema.user)
		.set({ invitedBy: invite.createdBy })
		.where(eq(schema.user.id, result.user.id));

	return json(result);
};
