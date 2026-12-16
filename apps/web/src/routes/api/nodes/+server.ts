import { json } from "@sveltejs/kit";
import { readLedgerEntries, readLedgerNodes } from "#lib/server/nodes";

export const GET = async () => {
	const entries = readLedgerEntries();
	const nodes = readLedgerNodes().map((node) => {
		const heartbeats = entries.filter(
			(e) => e.kind === "heartbeat" && (e.payload as { name?: string })?.name === node.name
		);
		const last = heartbeats[heartbeats.length - 1];
		const payload = (last?.payload ?? {}) as { time?: string; tip?: string };
		return {
			...node,
			lastHeartbeat: payload.time ?? null,
			lastTip: payload.tip ?? null
		};
	});
	return json({ nodes, ledgerEntries: entries.length }, { headers: { "Cache-Control": "no-store" } });
};
