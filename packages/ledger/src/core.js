import crypto from "node:crypto";
import _sodium from "libsodium-wrappers-sumo";

const B64 = "URLSAFE_NO_PADDING";

let sodiumInstance = null;

async function sodium() {
	if (!sodiumInstance) {
		await _sodium.ready;
		sodiumInstance = _sodium;
	}
	return sodiumInstance;
}

export function sha256Hex(text) {
	return crypto.createHash("sha256").update(text, "utf8").digest("hex");
}

export function sha256FileHex(data) {
	return crypto.createHash("sha256").update(data).digest("hex");
}

function sortedSigs(sigs) {
	return (sigs ?? [])
		.map((s) => ({ alg: s.alg, key: s.key, sig: s.sig }))
		.sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
}

export function canonical(entry) {
	return JSON.stringify({
		v: entry.v,
		seq: entry.seq,
		prev: entry.prev,
		time: entry.time,
		kind: entry.kind,
		payload: entry.payload,
		sigs: sortedSigs(entry.sigs)
	});
}

export function hashEntry(entry) {
	return sha256Hex(canonical(entry));
}

export function signedDigest(entry) {
	return hashEntry({ ...entry, sigs: [] });
}

export function makeEntry({ seq, prev, kind, payload, time = new Date().toISOString() }) {
	return { v: 1, seq, prev, time, kind, payload, sigs: [] };
}

export async function keygen() {
	const s = await sodium();
	const kp = s.crypto_sign_keypair();
	return {
		secret: s.to_base64(kp.privateKey, s.base64_variants[B64]),
		public: s.to_base64(kp.publicKey, s.base64_variants[B64])
	};
}

function toBytes(s, str) {
	return s.from_base64(str, s.base64_variants[B64]);
}

export async function signEntry(entry, secretKey) {
	const s = await sodium();
	const msg = Buffer.from(signedDigest(entry), "utf8");
	const sig = s.crypto_sign_detached(msg, toBytes(s, secretKey));
	const pk = s.crypto_sign_ed25519_sk_to_pk(toBytes(s, secretKey));
	return {
		alg: "ed25519",
		key: s.to_base64(pk, s.base64_variants[B64]),
		sig: s.to_base64(sig, s.base64_variants[B64])
	};
}

export async function verifySignature(entry, sig) {
	if (sig.alg !== "ed25519") return false;
	const s = await sodium();
	const msg = Buffer.from(signedDigest(entry), "utf8");
	try {
		return s.crypto_sign_verify_detached(toBytes(s, sig.sig), msg, toBytes(s, sig.key));
	} catch {
		return false;
	}
}

export async function signText(text, secretKey) {
	const s = await sodium();
	const sig = s.crypto_sign_detached(Buffer.from(String(text), "utf8"), toBytes(s, secretKey));
	const pk = s.crypto_sign_ed25519_sk_to_pk(toBytes(s, secretKey));
	return {
		alg: "ed25519",
		key: s.to_base64(pk, s.base64_variants[B64]),
		sig: s.to_base64(sig, s.base64_variants[B64])
	};
}

export async function verifyText(text, signature) {
	if (!signature || signature.alg !== "ed25519" || !signature.key || !signature.sig) return false;
	const s = await sodium();
	try {
		return s.crypto_sign_verify_detached(
			toBytes(s, signature.sig),
			Buffer.from(String(text), "utf8"),
			toBytes(s, signature.key)
		);
	} catch {
		return false;
	}
}

export async function verifyMultisig(entry, trustedKeys, threshold) {
	let count = 0;
	const seen = new Set();
	for (const sig of entry.sigs ?? []) {
		if (sig.alg !== "ed25519" || seen.has(sig.key)) continue;
		seen.add(sig.key);
		if (trustedKeys.includes(sig.key) && (await verifySignature(entry, sig))) count++;
	}
	return count >= threshold;
}

export async function verifyChain(entries, { trustedKeys = [], threshold = 0 } = {}) {
	if (!Array.isArray(entries) || entries.length === 0) {
		return ["ledger is empty"];
	}
	const issues = [];
	let prev = "0".repeat(64);
	for (let i = 0; i < entries.length; i++) {
		const e = entries[i];
		if (e.seq !== i + 1) issues.push(`seq ${e.seq} is not ${i + 1}`);
		if (e.prev !== prev) issues.push(`broken hash link at seq ${e.seq}`);
		if (threshold > 0 && !(await verifyMultisig(e, trustedKeys, threshold))) {
			issues.push(`insufficient valid signatures at seq ${e.seq}`);
		}
		prev = hashEntry(e);
	}
	return issues;
}

export async function appendEntry(entries, { kind, payload, keys }) {
	const last = entries[entries.length - 1];
	const entry = makeEntry({
		seq: entries.length + 1,
		prev: last ? hashEntry(last) : "0".repeat(64),
		kind,
		payload
	});
	for (const secret of keys) {
		const sig = await signEntry(entry, secret);
		if (!entry.sigs.some((x) => x.key === sig.key)) entry.sigs.push(sig);
	}
	entries.push(entry);
	return entry;
}

export async function publicFromSecret(secretKey) {
	const s = await sodium();
	return s.to_base64(
		s.crypto_sign_ed25519_sk_to_pk(toBytes(s, secretKey)),
		s.base64_variants[B64]
	);
}

export async function pickBestChain(candidates, { trustedKeys = [], threshold = 0 } = {}) {
	const valid = [];
	for (const chain of candidates) {
		if (!Array.isArray(chain)) continue;
		const issues = await verifyChain(chain, { trustedKeys, threshold });
		if (issues.length === 0) valid.push(chain);
	}
	if (valid.length === 0) return { chain: null, forks: [] };
	valid.sort((a, b) => b.length - a.length);
	const best = valid[0];
	const bestTip = hashEntry(best[best.length - 1]);
	const forks = valid.filter(
		(c) => c.length === best.length && hashEntry(c[c.length - 1]) !== bestTip
	);
	return { chain: best, forks };
}

export function opReturnHex(hexBytes) {
	if (!/^[0-9a-fA-F]+$/.test(hexBytes) || hexBytes.length % 2 !== 0) {
		throw new Error("anchor must be hex bytes");
	}
	const raw = Buffer.from(hexBytes, "hex");
	if (raw.length > 75) throw new Error("anchor too long for single OP_RETURN push (max 75 bytes)");
	const out = Buffer.concat([Buffer.from([0x6a, raw.length]), raw]);
	return out.toString("hex");
}
