import { describe, expect, it } from "vitest";
import {
	checkBreach,
	createVaultKey,
	decryptEntry,
	deriveMasterKey,
	encryptEntry,
	openVaultKey,
	randomBytes,
	sealVaultKey
} from "./index";

describe("vault crypto", () => {
	it("derives the same key from the same password and salt", async () => {
		const salt = randomBytes(16);
		const a = await deriveMasterKey("correct horse battery staple", salt);
		const b = await deriveMasterKey("correct horse battery staple", salt);
		expect(a).toEqual(b);
	});

	it("derives different keys from different passwords", async () => {
		const salt = randomBytes(16);
		const a = await deriveMasterKey("password-one", salt);
		const b = await deriveMasterKey("password-two", salt);
		expect(a).not.toEqual(b);
	});

	it("seals and opens the vault key with the master key", async () => {
		const masterKey = await deriveMasterKey("master-pass-123", randomBytes(16));
		const vaultKey = await createVaultKey();
		const sealed = await sealVaultKey(vaultKey, masterKey);
		const opened = await openVaultKey(sealed, masterKey);
		expect(opened).not.toBeNull();
		expect(opened).toEqual(vaultKey);
	});

	it("wrong master key cannot open the vault key", async () => {
		const masterKey = await deriveMasterKey("right-pass-123", randomBytes(16));
		const wrongKey = await deriveMasterKey("wrong-pass-123", randomBytes(16));
		const vaultKey = await createVaultKey();
		const sealed = await sealVaultKey(vaultKey, masterKey);
		const opened = await openVaultKey(sealed, wrongKey);
		expect(opened).toBeNull();
	});

	it("entries roundtrip under the vault key", async () => {
		const vaultKey = await createVaultKey();
		const sealed = await encryptEntry("artirfs-secret-値-🔐", vaultKey);
		expect(sealed).not.toContain("artirfs-secret");
		const opened = await decryptEntry(sealed, vaultKey);
		expect(opened).toBe("artirfs-secret-値-🔐");
	});

	it("tampered ciphertext is rejected", async () => {
		const vaultKey = await createVaultKey();
		const sealed = await encryptEntry("important", vaultKey);
		const idx = Math.floor(sealed.length / 2);
		const replacement = sealed[idx] === "A" ? "B" : "A";
		const tampered = sealed.slice(0, idx) + replacement + sealed.slice(idx + 1);
		const opened = await decryptEntry(tampered, vaultKey);
		expect(opened).toBeNull();
	});

	it("wrong vault key cannot decrypt an entry", async () => {
		const vaultKey = await createVaultKey();
		const otherKey = await createVaultKey();
		const sealed = await encryptEntry("important", vaultKey);
		const opened = await decryptEntry(sealed, otherKey);
		expect(opened).toBeNull();
	});

	it("breach check returns a number or null, never throws", async () => {
		const result = await checkBreach("password");
		expect(result === null || typeof result === "number").toBe(true);
	});
});
