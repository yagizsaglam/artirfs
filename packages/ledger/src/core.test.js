import { describe, expect, it } from "vitest";
import {
	appendEntry,
	hashEntry,
	keygen,
	makeEntry,
	opReturnHex,
	pickBestChain,
	publicFromSecret,
	signEntry,
	signText,
	verifyChain,
	verifySignature,
	verifyText
} from "./core.js";

async function buildChain(n = 3) {
	const a = await keygen();
	const b = await keygen();
	const c = await keygen();
	const entries = [];
	for (let i = 0; i < n; i++) {
		const entry = makeEntry({
			seq: i + 1,
			prev: i === 0 ? "0".repeat(64) : hashEntry(entries[i - 1]),
			kind: "test",
			payload: { n: i }
		});
		entry.sigs.push(await signEntry(entry, a.secret));
		entries.push(entry);
	}
	return { entries, keys: [a, b, c] };
}

describe("witness ledger", () => {
	it("appends with linked hashes and verifies", async () => {
		const { entries, keys } = await buildChain();
		const issues = await verifyChain(entries, { trustedKeys: [keys[0].public], threshold: 1 });
		expect(issues).toEqual([]);
	});

	it("detects a tampered payload", async () => {
		const { entries, keys } = await buildChain();
		entries[1].payload = { n: "tampered" };
		const issues = await verifyChain(entries, { trustedKeys: [keys[0].public], threshold: 1 });
		expect(issues.length).toBeGreaterThan(0);
	});

	it("detects a broken link (deleted entry)", async () => {
		const { entries, keys } = await buildChain();
		entries.splice(1, 1);
		const issues = await verifyChain(entries, { trustedKeys: [keys[0].public], threshold: 1 });
		expect(issues.some((i) => i.includes("broken hash link"))).toBe(true);
	});

	it("rejects an untrusted signer", async () => {
		const { entries } = await buildChain();
		const outsider = await keygen();
		const issues = await verifyChain(entries, { trustedKeys: [outsider.public], threshold: 1 });
		expect(issues.some((i) => i.includes("insufficient valid signatures"))).toBe(true);
	});

	it("enforces N-of-M multisig (2 of 3)", async () => {
		const { entries, keys } = await buildChain(1);
		const entry = entries[0];
		entry.sigs.push(await signEntry(entry, keys[1].secret));
		expect(
			await verifyChain(entries, {
				trustedKeys: keys.map((k) => k.public),
				threshold: 2
			})
		).toEqual([]);
		expect(
			await verifyChain(entries, {
				trustedKeys: keys.map((k) => k.public),
				threshold: 3
			})
		).not.toEqual([]);
	});

	it("counts each signer once (duplicate sigs do not raise the count)", async () => {
		const { entries, keys } = await buildChain(1);
		const entry = entries[0];
		entry.sigs.push(await signEntry(entry, keys[0].secret));
		expect(entry.sigs.length).toBe(2);
		expect(
			await verifyChain(entries, { trustedKeys: [keys[0].public], threshold: 1 })
		).toEqual([]);
		expect(
			await verifyChain(entries, {
				trustedKeys: keys.map((k) => k.public),
				threshold: 2
			})
		).not.toEqual([]);
	});

	it("verifies individual signatures and rejects forgeries", async () => {
		const entry = makeEntry({ seq: 1, prev: "0".repeat(64), kind: "x", payload: { a: 1 } });
		const k = await keygen();
		const sig = await signEntry(entry, k.secret);
		expect(await verifySignature(entry, sig)).toBe(true);
		entry.payload = { a: 2 };
		expect(await verifySignature(entry, sig)).toBe(false);
	});

	it("appends via appendEntry with multiple keys", async () => {
		const a = await keygen();
		const b = await keygen();
		const entries = [];
		await appendEntry(entries, { kind: "decision", payload: { x: 1 }, keys: [a.secret, b.secret] });
		expect(entries.length).toBe(1);
		expect(entries[0].prev).toBe("0".repeat(64));
		const issues = await verifyChain(entries, {
			trustedKeys: [a.public, b.public],
			threshold: 2
		});
		expect(issues).toEqual([]);
	});

	it("builds a valid OP_RETURN output", () => {
		const hex = opReturnHex("aabbccdd");
		expect(hex).toBe("6a04aabbccdd");
	});

	it("rejects non-hex and oversized anchors", () => {
		expect(() => opReturnHex("zz")).toThrow();
		expect(() => opReturnHex("ab".repeat(80))).toThrow();
	});

	it("signs and verifies text for node authentication", async () => {
		const k = await keygen();
		const sig = await signText("artirfs-node-claim:donor:123", k.secret);
		expect(sig.key).toBe(k.public);
		expect(await verifyText("artirfs-node-claim:donor:123", sig)).toBe(true);
		expect(await verifyText("artirfs-node-claim:donor:124", sig)).toBe(false);
	});

	it("derives the public key from a secret", async () => {
		const k = await keygen();
		const pub = await publicFromSecret(k.secret);
		expect(pub).toBe(k.public);
	});

	it("sync: picks the longest valid chain", async () => {
		const { entries, keys } = await buildChain(2);
		const longer = structuredClone(entries);
		await appendEntry(longer, { kind: "test", payload: { n: 2 }, keys: [keys[0].secret] });
		const { chain, forks } = await pickBestChain([entries, longer], {
			trustedKeys: [keys[0].public],
			threshold: 1
		});
		expect(chain.length).toBe(3);
		expect(forks).toEqual([]);
	});

	it("sync: flags a fork when two valid chains differ at the same length", async () => {
		const a = await keygen();
		const chainA = [];
		const chainB = [];
		const entry = { v: 1, seq: 1, prev: "0".repeat(64), time: new Date().toISOString(), kind: "x", payload: { a: 1 }, sigs: [] };
		chainA.push(structuredClone(entry));
		chainB.push(structuredClone(entry));
		chainA[0].payload = { a: 1 };
		chainB[0].payload = { a: 2 };
		chainA[0].sigs.push(await signEntry(chainA[0], a.secret));
		chainB[0].sigs.push(await signEntry(chainB[0], a.secret));
		const { chain, forks } = await pickBestChain([chainA, chainB], {
			trustedKeys: [a.public],
			threshold: 1
		});
		expect(chain).not.toBeNull();
		expect(forks.length).toBe(1);
	});

	it("sync: ignores invalid chains and returns null when nothing is valid", async () => {
		const k = await keygen();
		const bad = [{ v: 1, seq: 1, prev: "0".repeat(64), time: "x", kind: "x", payload: {}, sigs: [] }];
		const { chain } = await pickBestChain([bad], { trustedKeys: [k.public], threshold: 1 });
		expect(chain).toBeNull();
	});
});
