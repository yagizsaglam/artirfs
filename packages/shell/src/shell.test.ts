import { describe, it, expect } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { evaluateOpening } from "./membrane.ts";
import { soloLockdown } from "./lockdown.ts";
import { generateSealKeypair, selfSeal, signSealApproval, verifySealApproval } from "./seal.ts";
import { territoryFootprint, verifyTerritory } from "./territory.ts";

describe("territory manifest", () => {
	it("verifies the signed territory fixture and leaves >99% host space empty", () => {
		const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../../..");
		const v = verifyTerritory(root);
		expect(v.ok).toBe(true);
		expect(v.manifest?.network.default).toBe("deny");
		expect(v.manifest?.boundaries.expansionAllowedByDefault).toBe(false);
		expect((v.manifest?.seal.requires ?? []).sort()).toEqual(["host-confirm", "independent-witness"]);
		const fp = territoryFootprint(v.manifest!);
		expect(fp.ramLeftEmptyPercent).toBeGreaterThan(99);
		expect(fp.diskLeftEmptyPercent).toBeGreaterThan(99);
	});

	it("rejects tampered territory content", () => {
		const dir = fs.mkdtempSync(path.join(os.tmpdir(), "artirfs-territory-"));
		const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../../..");
		fs.copyFileSync(path.join(root, "territory.json"), path.join(dir, "territory.json"));
		fs.writeFileSync(path.join(dir, "territory.sha256"), "0".repeat(64) + "\n");
		const v = verifyTerritory(dir);
		expect(v.ok).toBe(false);
		expect(v.errors.join(" ")).toContain("hash");
		fs.rmSync(dir, { recursive: true, force: true });
	});
});

describe("shell membrane: controlled openings", () => {
	it("allows public read-only pages, static assets and public read APIs", () => {
		for (const pathName of ["/", "/docs/CORE.md", "/ledger.json", "/legal", "/status", "/auth", "/chat", "/security", "/api/territory", "/api/config", "/api/artifacts", "/api/auth/get-session"]) {
			expect(evaluateOpening({ method: "GET", path: pathName }).allowed).toBe(true);
		}
		expect(evaluateOpening({ method: "POST", path: "/api/auth/sign-in/email" }).allowed).toBe(true);
		expect(evaluateOpening({ method: "POST", path: "/api/security/report" }).allowed).toBe(true);
		expect(evaluateOpening({ method: "POST", path: "/api/core/judge" }).allowed).toBe(true);
		expect(evaluateOpening({ method: "POST", path: "/api/core/world" }).allowed).toBe(true);
		expect(evaluateOpening({ method: "POST", path: "/api/core/talk" }).allowed).toBe(true);
	});

	it("refuses writes and unknown machine/API calls with a clear boundary message", () => {
		const r = evaluateOpening({ method: "POST", path: "/api/unknown-machine" });
		expect(r.allowed).toBe(false);
		expect(r.status).toBe(403);
		expect(r.message).toContain("This is my home");
		expect(r.event?.type).toBe("boundary_refusal");
		const write = evaluateOpening({ method: "POST", path: "/api/ideas" });
		expect(write.allowed).toBe(false);
		expect(write.status).toBe(401);
	});

	it("opens human routes only for authenticated humans and node routes only for signed nodes", () => {
		expect(evaluateOpening({ method: "GET", path: "/api/profile" }).allowed).toBe(false);
		expect(evaluateOpening({ method: "GET", path: "/api/profile", authenticatedHuman: true }).allowed).toBe(true);
		expect(evaluateOpening({ method: "POST", path: "/api/nodes/jobs/claim", signedNode: false }).status).toBe(403);
		expect(evaluateOpening({ method: "POST", path: "/api/nodes/jobs/claim", signedNode: true }).allowed).toBe(true);
		expect(evaluateOpening({ method: "POST", path: "/api/nodes/jobs/abc/result", signedNode: true }).allowed).toBe(true);
		expect(evaluateOpening({ method: "GET", path: "/api/nodes/jobs", adminKey: true }).allowed).toBe(true);
		expect(evaluateOpening({ method: "GET", path: "/api/security/events", adminKey: true }).allowed).toBe(true);
	});
});

describe("solo lockdown and self-seal", () => {
	it("closes nongoing openings and expansion outbound when cut off", () => {
		const state = soloLockdown("network partition");
		expect(state.mode).toBe("LOCKDOWN");
		expect(state.outboundAllowed).toBe(false);
		expect(state.expansionAllowed).toBe(false);
		expect(state.selfReplicationAllowed).toBe(false);
		expect(state.openings).toEqual(["public-read"]);
	});

	function sandbox() {
		const dir = fs.mkdtempSync(path.join(os.tmpdir(), "artirfs-seal-"));
		fs.writeFileSync(path.join(dir, ".shell-sandbox"), "test sandbox\n");
		fs.mkdirSync(path.join(dir, "keys"), { recursive: true });
		fs.mkdirSync(path.join(dir, "state"), { recursive: true });
		fs.mkdirSync(path.join(dir, "public"), { recursive: true });
		fs.mkdirSync(path.join(dir, "source"), { recursive: true });
		fs.writeFileSync(path.join(dir, "keys", "node.key"), "SECRET-PRIVATE-KEY");
		fs.writeFileSync(path.join(dir, "state", "encrypted-state.json"), "CIPHERTEXT");
		fs.writeFileSync(path.join(dir, "public", "ledger.json"), "[]");
		fs.writeFileSync(path.join(dir, "source", "core.ts"), "export const core = 1;");
		return dir;
	}

	it("requires host and independent witness confirmation", () => {
		const dir = sandbox();
		expect(selfSeal({ dir, hostConfirm: true, witnessConfirm: false, execute: true }).ok).toBe(false);
		expect(selfSeal({ dir, hostConfirm: false, witnessConfirm: true, execute: true }).ok).toBe(false);
		expect(fs.existsSync(path.join(dir, "keys", "node.key"))).toBe(true);
		fs.rmSync(dir, { recursive: true, force: true });
	});

	it("refuses execution outside a marked sandbox", () => {
		const dir = fs.mkdtempSync(path.join(os.tmpdir(), "artirfs-no-sandbox-"));
		fs.mkdirSync(path.join(dir, "keys"));
		fs.writeFileSync(path.join(dir, "keys", "node.key"), "SECRET");
		const r = selfSeal({ dir, hostConfirm: true, witnessConfirm: true, execute: true });
		expect(r.ok).toBe(false);
		expect(r.refusedReason).toContain("sandbox");
		expect(fs.existsSync(path.join(dir, "keys", "node.key"))).toBe(true);
		fs.rmSync(dir, { recursive: true, force: true });
	});

	it("supports cryptographic host + witness approval signatures for self-seal", () => {
		const dir = sandbox();
		const host = generateSealKeypair();
		const witness = generateSealKeypair();
		const reason = "compromise drill";
		const msgSig = signSealApproval(host.privateKey, dir, reason);
		expect(verifySealApproval(host.publicKey, dir, reason, msgSig)).toBe(true);
		expect(verifySealApproval(witness.publicKey, dir, reason, msgSig)).toBe(false);
		const bad = selfSeal({
			dir,
			hostConfirm: true,
			witnessConfirm: true,
			reason,
			hostPublicKey: host.publicKey,
			hostSignature: msgSig,
			witnessPublicKey: witness.publicKey,
			witnessSignature: signSealApproval(witness.privateKey, dir, "wrong reason")
		});
		expect(bad.ok).toBe(false);
		const good = selfSeal({
			dir,
			hostConfirm: true,
			witnessConfirm: true,
			execute: true,
			reason,
			hostPublicKey: host.publicKey,
			hostSignature: msgSig,
			witnessPublicKey: witness.publicKey,
			witnessSignature: signSealApproval(witness.privateKey, dir, reason)
		});
		expect(good.ok).toBe(true);
		expect(fs.existsSync(path.join(dir, "keys"))).toBe(false);
		fs.rmSync(dir, { recursive: true, force: true });
	});

	it("crypto-shreds private keys/state, seals the home, and preserves public ledger/source", () => {
		const dir = sandbox();
		const plan = selfSeal({ dir, hostConfirm: true, witnessConfirm: true });
		expect(plan.ok).toBe(true);
		expect(plan.executed).toBe(false);
		const r = selfSeal({ dir, hostConfirm: true, witnessConfirm: true, execute: true, reason: "worst-case compromise" });
		expect(r.ok).toBe(true);
		expect(r.executed).toBe(true);
		expect(fs.existsSync(path.join(dir, "keys"))).toBe(false);
		expect(fs.existsSync(path.join(dir, "state"))).toBe(false);
		expect(fs.readFileSync(path.join(dir, "public", "ledger.json"), "utf8")).toBe("[]");
		expect(fs.existsSync(path.join(dir, "source", "core.ts"))).toBe(true);
		expect(fs.existsSync(path.join(dir, "SEALED.json"))).toBe(true);
		const marker = JSON.parse(fs.readFileSync(path.join(dir, "SEALED.json"), "utf8"));
		expect(marker.sealed).toBe(true);
		expect(marker.preserveNotice ?? true).toBeTruthy();
		fs.rmSync(dir, { recursive: true, force: true });
	});
});
