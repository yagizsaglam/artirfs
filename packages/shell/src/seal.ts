import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

export function sealApprovalMessage(dir: string, reason = ""): string {
	return `artirfs-self-seal:v1:${path.resolve(dir)}:${reason}`;
}

export function generateSealKeypair(): { publicKey: string; privateKey: string } {
	const pair = crypto.generateKeyPairSync("ed25519");
	return {
		publicKey: pair.publicKey.export({ type: "spki", format: "pem" }).toString(),
		privateKey: pair.privateKey.export({ type: "pkcs8", format: "pem" }).toString()
	};
}

export function signSealApproval(privateKeyPem: string, dir: string, reason = ""): string {
	return crypto.sign(null, Buffer.from(sealApprovalMessage(dir, reason), "utf8"), privateKeyPem).toString("base64");
}

export function verifySealApproval(publicKeyPem: string, dir: string, reason: string, signature: string): boolean {
	try {
		return crypto.verify(null, Buffer.from(sealApprovalMessage(dir, reason), "utf8"), publicKeyPem, Buffer.from(signature, "base64"));
	} catch {
		return false;
	}
}

export type SealReport = {
	ok: boolean;
	executed: boolean;
	dir: string;
	refusedReason?: string;
	shredded: string[];
	preserved: string[];
	marker: string | null;
	at: string;
};

function walkFiles(dir: string): string[] {
	if (!fs.existsSync(dir)) return [];
	const out: string[] = [];
	for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
		const full = path.join(dir, entry.name);
		if (entry.isDirectory()) out.push(...walkFiles(full));
		else if (entry.isFile()) out.push(full);
	}
	return out;
}

function zeroizeAndUnlink(file: string) {
	try {
		const size = fs.statSync(file).size;
		fs.writeFileSync(file, Buffer.alloc(Math.max(1, size), 0));
	} catch {
		/* best effort */
	}
	try {
		fs.unlinkSync(file);
	} catch {
		/* ignore */
	}
}

/**
 * Prototype self-seal: destroys private keys and encrypted state keys, disables the home,
 * preserves the public ledger/source/incident metadata. Requires host + independent witness
 * confirmation and only runs inside a marked sandbox directory.
 */
export function selfSeal(input: {
	dir: string;
	hostConfirm: boolean;
	witnessConfirm: boolean;
	execute?: boolean;
	reason?: string;
	hostPublicKey?: string;
	witnessPublicKey?: string;
	hostSignature?: string;
	witnessSignature?: string;
}): SealReport {
	const dir = path.resolve(input.dir);
	const at = new Date().toISOString();
	const base: SealReport = { ok: false, executed: false, dir, shredded: [], preserved: [], marker: null, at };
	if (!input.hostConfirm || !input.witnessConfirm) {
		return { ...base, refusedReason: "self-seal requires both host-confirm and independent-witness confirmation" };
	}
	if (input.hostPublicKey || input.witnessPublicKey) {
		const reason = input.reason ?? "worst-case compromise / host-authorised self-seal";
		const hostOk = Boolean(input.hostPublicKey && input.hostSignature && verifySealApproval(input.hostPublicKey, dir, reason, input.hostSignature));
		const witnessOk = Boolean(input.witnessPublicKey && input.witnessSignature && verifySealApproval(input.witnessPublicKey, dir, reason, input.witnessSignature));
		if (!hostOk || !witnessOk) return { ...base, refusedReason: "signature-based seal approval failed (host + independent witness signatures required)" };
	}
	if (!fs.existsSync(dir)) return { ...base, refusedReason: "territory directory not found" };
	if (!fs.existsSync(path.join(dir, ".shell-sandbox"))) {
		return { ...base, refusedReason: "refusing self-seal outside a marked .shell-sandbox (prototype safety lock)" };
	}
	const shredDirs = ["keys", "state"].map((d) => path.join(dir, d));
	const preserveDirs = ["public", "source"].map((d) => path.join(dir, d));
	const shredFiles = shredDirs.flatMap(walkFiles);
	const preserveFiles = preserveDirs.flatMap(walkFiles);
	if (!input.execute) {
		return {
			...base,
			ok: true,
			executed: false,
			shredded: shredFiles.map((f) => path.relative(dir, f)),
			preserved: preserveFiles.map((f) => path.relative(dir, f))
		};
	}
	for (const file of shredFiles) zeroizeAndUnlink(file);
	for (const d of shredDirs) {
		try {
			if (fs.existsSync(d)) fs.rmSync(d, { recursive: true, force: true });
		} catch {
			/* ignore */
		}
	}
	const markerPath = path.join(dir, "SEALED.json");
	const record = {
		sealed: true,
		at,
		reason: input.reason ?? "worst-case compromise / host-authorised self-seal",
		requires: ["host-confirm", "independent-witness"],
		shredded: shredFiles.map((f) => path.relative(dir, f)),
		preserved: preserveFiles.map((f) => path.relative(dir, f)),
		honestLimit: "private state keys zeroized/unlinked; public ledger/source preserved; copies/backups cannot be guaranteed erased"
	};
	fs.writeFileSync(markerPath, JSON.stringify(record, null, 2) + "\n");
	return {
		...base,
		ok: true,
		executed: true,
		shredded: record.shredded,
		preserved: record.preserved,
		marker: path.relative(dir, markerPath)
	};
}
