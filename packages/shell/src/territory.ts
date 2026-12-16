import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import type { BoundaryAxioms } from "./types.ts";

export type TerritoryManifest = {
	version: number;
	identity: string;
	updatedAt: string;
	host: { name: string; consent: boolean; owner: string; revocable: boolean; location: string };
	resources: {
		claimed: { cpuQuotaPercent: number; memoryHighMb: number; memoryMaxMb: number; tasksMax: number; writableDiskMb: number; publicPorts: number[] };
		hostTotal: { cpuCores: number; memoryMb: number; diskGb: number };
		note: string;
	};
	storage: { code: string; codeMode: string; writable: string[]; private: string[] };
	network: {
		publicPorts: number[];
		localhostPorts: number[];
		openings: { name: string; mode: string; scope: string }[];
		default: string;
		outbound: string;
		scanning: boolean;
		selfReplication: boolean;
		counterAttack: boolean;
	};
	boundaries: Record<string, boolean | string>;
	seal: {
		policy: string;
		requires: string[];
		neverAutoTriggered: boolean;
		shred: string[];
		preserve: string[];
		honestLimit: string;
	};
	transparency: { publicLedger: string; anchors: string; territory: string; scope: string; externalWatchers: string };
	shell: { package: string; noPretrainedWeights: boolean; noNeuralCore: boolean; mathCore: string };
};

export type TerritoryVerification = {
	ok: boolean;
	root: string;
	file: string;
	sha256: string;
	expected: string | null;
	errors: string[];
	manifest: TerritoryManifest | null;
};

export function territoryRoot(start = process.cwd()): string {
	let dir = path.resolve(start);
	for (;;) {
		if (fs.existsSync(path.join(dir, "pnpm-workspace.yaml"))) return dir;
		const parent = path.dirname(dir);
		if (parent === dir) return path.resolve(start);
		dir = parent;
	}
}

export function territoryHash(root: string): { file: string; sha256: string; expected: string | null } {
	const file = path.join(root, "territory.json");
	const raw = fs.readFileSync(file);
	const sha256 = crypto.createHash("sha256").update(raw).digest("hex");
	const hashFile = path.join(root, "territory.sha256");
	const expected = fs.existsSync(hashFile) ? fs.readFileSync(hashFile, "utf8").trim().split(/\s+/)[0] : null;
	return { file, sha256, expected };
}

export function verifyTerritory(root = territoryRoot()): TerritoryVerification {
	const errors: string[] = [];
	const file = path.join(root, "territory.json");
	let manifest: TerritoryManifest | null = null;
	let sha256 = "";
	let expected: string | null = null;
	try {
		const h = territoryHash(root);
		sha256 = h.sha256;
		expected = h.expected;
		if (!expected) errors.push("territory.sha256 is missing");
		else if (expected !== sha256) errors.push("territory.json hash does not match territory.sha256");
		manifest = JSON.parse(fs.readFileSync(file, "utf8")) as TerritoryManifest;
	} catch (err) {
		errors.push(err instanceof Error ? err.message : "cannot read territory.json");
	}
	if (manifest) {
		if (manifest.version !== 1) errors.push("unsupported territory version");
		if (!manifest.host?.consent) errors.push("host consent is missing");
		if (manifest.network?.default !== "deny") errors.push("network default must be deny");
		if (manifest.network?.selfReplication !== false) errors.push("selfReplication must be false");
		if (manifest.network?.counterAttack !== false) errors.push("counterAttack must be false");
		if (manifest.network?.scanning !== false) errors.push("scanning must be false");
		if (manifest.boundaries?.stayWithinAssignedTerritory !== true) errors.push("stayWithinAssignedTerritory must be true");
		if (manifest.boundaries?.expansionAllowedByDefault !== false) errors.push("expansionAllowedByDefault must be false");
		if (manifest.seal?.neverAutoTriggered !== true) errors.push("seal must never auto-trigger");
		if (!manifest.seal?.requires?.includes("host-confirm") || !manifest.seal?.requires?.includes("independent-witness")) {
			errors.push("seal requires host-confirm + independent-witness");
		}
	}
	return { ok: errors.length === 0, root, file, sha256, expected, errors, manifest };
}

export function territoryFootprint(manifest: TerritoryManifest) {
	const totalRam = manifest.resources.hostTotal.memoryMb;
	const totalDisk = manifest.resources.hostTotal.diskGb * 1024;
	const claimedRam = manifest.resources.claimed.memoryMaxMb;
	const claimedDisk = manifest.resources.claimed.writableDiskMb;
	return {
		ramClaimedPercent: Number(((claimedRam / totalRam) * 100).toFixed(3)),
		diskClaimedPercent: Number(((claimedDisk / totalDisk) * 100).toFixed(3)),
		cpuClaimedPercent: Number(((manifest.resources.claimed.cpuQuotaPercent / 100 / manifest.resources.hostTotal.cpuCores) * 100).toFixed(3)),
		ramLeftEmptyPercent: Number((100 - (claimedRam / totalRam) * 100).toFixed(3)),
		diskLeftEmptyPercent: Number((100 - (claimedDisk / totalDisk) * 100).toFixed(3))
	};
}

export type { BoundaryAxioms };
