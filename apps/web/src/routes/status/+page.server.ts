import { count } from "drizzle-orm";
import { getDb, schema } from "@artirfs/db";
import { readLedgerEntries, readLedgerNodes } from "#lib/server/nodes";
import { loadPublicHomeDesign } from "#lib/server/design";
import type { PageServerLoad } from "./$types";

type LedgerLike = { kind?: string; time?: string; payload?: { name?: string; time?: string } };

export const load: PageServerLoad = async () => {
	let users: number | null = null;
	try {
		const db = getDb();
		const rows = await db.select({ n: count() }).from(schema.user);
		users = rows[0]?.n ?? 0;
	} catch {
		users = null;
	}
	const entries = readLedgerEntries() as LedgerLike[];
	const nodes = readLedgerNodes().map((node) => {
		let lastHeartbeat: string | null = null;
		for (let i = entries.length - 1; i >= 0; i--) {
			const e = entries[i];
			if (e.kind === "heartbeat" && e.payload?.name === node.name) {
				lastHeartbeat = e.payload?.time ?? e.time ?? null;
				break;
			}
		}
		return { ...node, lastHeartbeat };
	});
	const last = entries[entries.length - 1];
	const publicHome = await loadPublicHomeDesign();
	return {
		users,
		nodes,
		ledgerSeq: entries.length,
		lastLedgerTime: last?.time ?? null,
		publicHomeVersion: publicHome.version
	};
};
