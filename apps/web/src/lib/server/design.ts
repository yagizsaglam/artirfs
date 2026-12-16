import { randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@artirfs/db";
import {
	PUBLIC_HOME_ID,
	PUBLIC_HOME_V1,
	defaultUserDesign,
	normalizeUserDesign,
	type UserDesign
} from "#lib/design";

export type PublicHomeDesign = {
	id: string;
	version: number;
	spec: unknown;
	updatedBy: string;
	reason: string | null;
};

function parseSpec(raw: string): unknown {
	try {
		return JSON.parse(raw);
	} catch {
		return PUBLIC_HOME_V1.spec;
	}
}

export async function loadPublicHomeDesign(): Promise<PublicHomeDesign> {
	try {
		const db = getDb();
		const row = await db.query.siteDesign.findFirst({ where: eq(schema.siteDesign.id, PUBLIC_HOME_ID) });
		if (row) {
			return {
				id: row.id,
				version: row.version,
				spec: parseSpec(row.spec),
				updatedBy: row.updatedBy,
				reason: row.reason
			};
		}
	} catch {
		/* fall back to code version before the design table exists */
	}
	return {
		id: PUBLIC_HOME_V1.id,
		version: PUBLIC_HOME_V1.version,
		spec: PUBLIC_HOME_V1.spec,
		updatedBy: PUBLIC_HOME_V1.updatedBy,
		reason: PUBLIC_HOME_V1.reason
	};
}

export async function loadUserDesign(userId: string): Promise<UserDesign | null> {
	try {
		const db = getDb();
		const row = await db.query.userDesign.findFirst({ where: eq(schema.userDesign.userId, userId) });
		if (!row) return null;
		return normalizeUserDesign(JSON.parse(row.state));
	} catch {
		return null;
	}
}

export async function saveUserDesign(userId: string, input: unknown): Promise<UserDesign> {
	const design = normalizeUserDesign(input);
	const db = getDb();
	const now = new Date();
	await db
		.insert(schema.userDesign)
		.values({ id: randomBytes(12).toString("hex"), userId, state: JSON.stringify(design), updatedAt: now })
		.onConflictDoUpdate({
			target: schema.userDesign.userId,
			set: { state: JSON.stringify(design), updatedAt: now }
		});
	return design;
}

export async function deleteUserDesign(userId: string): Promise<UserDesign> {
	try {
		const db = getDb();
		await db.delete(schema.userDesign).where(eq(schema.userDesign.userId, userId));
	} catch {
		/* table may not exist yet */
	}
	return defaultUserDesign();
}

export async function publishPublicHomeDesign(input: {
	version: number;
	spec: unknown;
	updatedBy: string;
	reason?: string;
}): Promise<PublicHomeDesign> {
	if (!Number.isInteger(input.version) || input.version < 2) {
		throw new Error("public home design versions start at 2 and only move forward");
	}
	const db = getDb();
	const now = new Date();
	const spec = JSON.stringify(input.spec ?? PUBLIC_HOME_V1.spec);
	await db
		.insert(schema.siteDesign)
		.values({
			id: PUBLIC_HOME_ID,
			version: input.version,
			spec,
			updatedBy: input.updatedBy,
			reason: input.reason ?? null,
			createdAt: now,
			updatedAt: now
		})
		.onConflictDoUpdate({
			target: schema.siteDesign.id,
			set: {
				version: input.version,
				spec,
				updatedBy: input.updatedBy,
				reason: input.reason ?? null,
				updatedAt: now
			}
		});
	return {
		id: PUBLIC_HOME_ID,
		version: input.version,
		spec: input.spec ?? PUBLIC_HOME_V1.spec,
		updatedBy: input.updatedBy,
		reason: input.reason ?? null
	};
}
