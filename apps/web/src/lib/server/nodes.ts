import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { sha256Hex, verifyText } from "@artirfs/ledger";
import { logSecurityEvent } from "#lib/server/security";

export interface LedgerNode {
	name: string;
	url: string;
	publicKey: string;
	capabilities: string[];
	capacity: unknown;
	joined: string | null;
}

export function witnessDir(): string {
	return process.env.ARTIRFS_DOCS_DIR ?? join(process.cwd(), "docs", "witness");
}

export function readLedgerEntries(): Record<string, unknown>[] {
	const file = join(witnessDir(), "ledger.json");
	if (!existsSync(file)) return [];
	try {
		const parsed = JSON.parse(readFileSync(file, "utf8"));
		return Array.isArray(parsed) ? parsed : [];
	} catch {
		return [];
	}
}

export function readLedgerNodes(): LedgerNode[] {
	const entries = readLedgerEntries();
	return entries
		.filter((e) => e.kind === "node")
		.map((e) => {
			const payload = (e.payload ?? {}) as Record<string, unknown>;
			return {
				name: String(payload.name ?? ""),
				url: String(payload.url ?? ""),
				publicKey: String(payload.publicKey ?? ""),
				capabilities: Array.isArray(payload.capabilities)
					? payload.capabilities.map(String)
					: ["mirror"],
				capacity: payload.capacity ?? null,
				joined: payload.joined ? String(payload.joined) : null
			};
		});
}

export function findLedgerNode(name: string): LedgerNode | null {
	return readLedgerNodes().find((n) => n.name === name) ?? null;
}

export function claimMessage(node: string, timestamp: string): string {
	return `artirfs-node-claim:${node}:${timestamp}`;
}

export function resultMessage(node: string, jobId: string, result: string, timestamp: string): string {
	return `artirfs-node-result:${node}:${jobId}:${sha256Hex(result)}:${timestamp}`;
}

const MAX_CLOCK_SKEW_MS = 5 * 60 * 1000;

export async function verifyNodeRequest(
	request: Request,
	messageFor: (node: string, timestamp: string) => string
): Promise<{ node: LedgerNode; timestamp: string } | { error: string; status: number }> {
	const nodeName = request.headers.get("x-artirfs-node") ?? "";
	const timestamp = request.headers.get("x-artirfs-time") ?? "";
	const sig = request.headers.get("x-artirfs-sig") ?? "";
	if (!nodeName || !timestamp || !sig) {
		await logSecurityEvent({
			type: "node_auth_failed",
			severity: "medium",
			path: new URL(request.url).pathname,
			headers: request.headers,
			detail: "missing node auth headers"
		});
		return { error: "missing node auth headers", status: 401 };
	}
	const ts = Number(timestamp);
	if (!Number.isFinite(ts) || Math.abs(Date.now() - ts) > MAX_CLOCK_SKEW_MS) {
		await logSecurityEvent({
			type: "node_auth_failed",
			severity: "medium",
			path: new URL(request.url).pathname,
			headers: request.headers,
			detail: `stale node timestamp for node=${nodeName.slice(0, 60)}`
		});
		return { error: "stale or invalid node timestamp", status: 401 };
	}
	const node = findLedgerNode(nodeName);
	if (!node) {
		await logSecurityEvent({
			type: "node_auth_failed",
			severity: "high",
			path: new URL(request.url).pathname,
			headers: request.headers,
			detail: `unregistered node=${nodeName.slice(0, 60)}`
		});
		return { error: "node is not registered in the witness ledger", status: 403 };
	}
	const ok = await verifyText(messageFor(node.name, timestamp), {
		alg: "ed25519",
		key: node.publicKey,
		sig
	});
	if (!ok) {
		await logSecurityEvent({
			type: "node_auth_failed",
			severity: "high",
			path: new URL(request.url).pathname,
			headers: request.headers,
			detail: `bad signature for node=${node.name}`
		});
		return { error: "bad node signature", status: 401 };
	}
	return { node, timestamp };
}

export async function isAdminRequest(request: Request): Promise<boolean> {
	const adminKey = process.env.ARTIRFS_NODE_ADMIN_KEY;
	if (adminKey && request.headers.get("x-artirfs-admin-key") === adminKey) return true;
	if (request.headers.get("x-artirfs-admin-key")) return false;
	const { getAuth } = await import("#lib/server/auth");
	const session = await getAuth().api.getSession({ headers: request.headers });
	return session?.user.role === "teacher";
}
