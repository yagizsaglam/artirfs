import _sodium from "libsodium-wrappers-sumo";
import argon2 from "argon2";

let sodium: typeof _sodium | null = null;

export async function getSodium(): Promise<typeof _sodium> {
	if (!sodium) {
		await _sodium.ready;
		sodium = _sodium;
	}
	return sodium;
}

export function randomBytes(length: number): Uint8Array {
	const buf = new Uint8Array(length);
	crypto.getRandomValues(buf);
	return buf;
}

export async function deriveMasterKey(password: string, salt: Uint8Array): Promise<Uint8Array> {
	const raw = await argon2.hash(password, {
		type: argon2.argon2id,
		memoryCost: 65536,
		timeCost: 3,
		parallelism: 1,
		salt: Buffer.from(salt),
		raw: true,
		hashLength: 32
	});
	return new Uint8Array(raw);
}

export async function createVaultKey(): Promise<Uint8Array> {
	const s = await getSodium();
	return s.randombytes_buf(s.crypto_secretbox_KEYBYTES);
}

function concat(a: Uint8Array, b: Uint8Array): Uint8Array {
	const out = new Uint8Array(a.length + b.length);
	out.set(a, 0);
	out.set(b, a.length);
	return out;
}

function b64url(bytes: Uint8Array): string {
	let bin = "";
	for (const byte of bytes) bin += String.fromCharCode(byte);
	return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function unb64url(text: string): Uint8Array {
	const pad = text.length % 4 === 0 ? "" : "=".repeat(4 - (text.length % 4));
	const bin = atob(text.replace(/-/g, "+").replace(/_/g, "/") + pad);
	const out = new Uint8Array(bin.length);
	for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
	return out;
}

export async function sealVaultKey(vaultKey: Uint8Array, masterKey: Uint8Array): Promise<string> {
	const s = await getSodium();
	const nonce = s.randombytes_buf(s.crypto_secretbox_NONCEBYTES);
	const cipher = s.crypto_secretbox_easy(vaultKey, nonce, masterKey);
	return b64url(concat(nonce, cipher));
}

export async function openVaultKey(sealed: string, masterKey: Uint8Array): Promise<Uint8Array | null> {
	const s = await getSodium();
	const raw = unb64url(sealed);
	const nonce = raw.slice(0, s.crypto_secretbox_NONCEBYTES);
	const cipher = raw.slice(s.crypto_secretbox_NONCEBYTES);
	try {
		return s.crypto_secretbox_open_easy(cipher, nonce, masterKey);
	} catch {
		return null;
	}
}

export async function encryptEntry(plain: string, vaultKey: Uint8Array): Promise<string> {
	const s = await getSodium();
	const nonce = s.randombytes_buf(s.crypto_aead_xchacha20poly1305_ietf_NPUBBYTES);
	const cipher = s.crypto_aead_xchacha20poly1305_ietf_encrypt(
		plain,
		null,
		null,
		nonce,
		vaultKey
	);
	return b64url(concat(nonce, cipher));
}

export async function decryptEntry(sealed: string, vaultKey: Uint8Array): Promise<string | null> {
	const s = await getSodium();
	const raw = unb64url(sealed);
	const nonce = raw.slice(0, s.crypto_aead_xchacha20poly1305_ietf_NPUBBYTES);
	const cipher = raw.slice(s.crypto_aead_xchacha20poly1305_ietf_NPUBBYTES);
	try {
		const out = s.crypto_aead_xchacha20poly1305_ietf_decrypt(
			null,
			cipher,
			null,
			nonce,
			vaultKey
		);
		return s.to_string(out);
	} catch {
		return null;
	}
}

async function sha1Hex(text: string): Promise<string> {
	const bytes = new TextEncoder().encode(text.toLowerCase());
	const digest = await crypto.subtle.digest("SHA-1", bytes);
	const view = new Uint8Array(digest);
	let hex = "";
	for (const byte of view) hex += byte.toString(16).padStart(2, "0");
	return hex.toUpperCase();
}

export async function checkBreach(password: string): Promise<number | null> {
	const hash = await sha1Hex(password);
	const prefix = hash.slice(0, 5);
	const suffix = hash.slice(5);
	try {
		const res = await fetch(`https://api.pwnedpasswords.com/range/${prefix}`);
		if (!res.ok) return null;
		const body = await res.text();
		const line = body.split("\n").find((l) => l.startsWith(suffix));
		if (!line) return 0;
		return parseInt(line.split(":")[1] ?? "0", 10);
	} catch {
		return null;
	}
}
