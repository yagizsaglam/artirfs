import { describe, it, expect } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { keygen, verifyChain, hashEntry } from "./core.js";
import { registerArtifact } from "./register.js";

function tempDir() {
	return fs.mkdtempSync(path.join(os.tmpdir(), "artirfs-register-"));
}

describe("registerArtifact", () => {
	it("appends a signed artifact entry to a ledger file", async () => {
		const dir = tempDir();
		const keyFile = path.join(dir, "node.key");
		const kp = await keygen();
		fs.writeFileSync(keyFile, kp.secret + "\n", { mode: 0o600 });

		const r = await registerArtifact({
			hash: "a".repeat(64),
			kind: "image",
			mime: "image/png",
			claimedOrigin: "human",
			uploader: "user-1",
			keyPath: keyFile,
			dir
		});

		expect(r.seq).toBe(1);
		const entries = JSON.parse(fs.readFileSync(path.join(dir, "ledger.json"), "utf8"));
		expect(entries).toHaveLength(1);
		expect(entries[0].kind).toBe("artifact");
		expect(entries[0].payload.hash).toBe("a".repeat(64));
		expect(entries[0].payload.claimedOrigin).toBe("human");
		const issues = await verifyChain(entries, { trustedKeys: [kp.public], threshold: 1 });
		expect(issues).toHaveLength(0);
	});

	it("links entries into a chain and keeps history", async () => {
		const dir = tempDir();
		const keyFile = path.join(dir, "node.key");
		const kp = await keygen();
		fs.writeFileSync(keyFile, kp.secret + "\n", { mode: 0o600 });

		const r1 = await registerArtifact({ hash: "b".repeat(64), kind: "text", mime: "text/plain", claimedOrigin: "ai", uploader: "u1", keyPath: keyFile, dir });
		const r2 = await registerArtifact({ hash: "c".repeat(64), kind: "audio", mime: "audio/mpeg", claimedOrigin: "unknown", uploader: "u2", keyPath: keyFile, dir });

		expect(r2.seq).toBe(r1.seq + 1);
		const entries = JSON.parse(fs.readFileSync(path.join(dir, "ledger.json"), "utf8"));
		expect(entries).toHaveLength(2);
		expect(entries[1].prev).toBe(hashEntry(entries[0]));
	});

	it("rejects an untrusted signer at verify time", async () => {
		const dir = tempDir();
		const keyFile = path.join(dir, "node.key");
		const kp = await keygen();
		fs.writeFileSync(keyFile, kp.secret + "\n", { mode: 0o600 });

		await registerArtifact({ hash: "d".repeat(64), kind: "file", mime: "application/octet-stream", claimedOrigin: "unknown", uploader: "u1", keyPath: keyFile, dir });
		const entries = JSON.parse(fs.readFileSync(path.join(dir, "ledger.json"), "utf8"));
		const issues = await verifyChain(entries, { trustedKeys: ["B".repeat(43)], threshold: 1 });
		expect(issues.length).toBeGreaterThan(0);
	});
});
