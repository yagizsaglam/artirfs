export interface Signature {
	alg: string;
	key: string;
	sig: string;
}

export function sha256Hex(text: string): string;
export function sha256FileHex(data: string | Uint8Array | Buffer): string;
export function canonical(entry: unknown): string;
export function hashEntry(entry: unknown): string;
export function signedDigest(entry: unknown): string;
export function makeEntry(input: {
	seq: number;
	prev: string;
	kind: string;
	payload: unknown;
	time?: string;
}): Record<string, unknown>;
export function keygen(): Promise<{ secret: string; public: string }>;
export function signEntry(entry: unknown, secretKey: string): Promise<Signature>;
export function verifySignature(entry: unknown, sig: Signature): Promise<boolean>;
export function signText(text: string, secretKey: string): Promise<Signature>;
export function verifyText(text: string, signature: Signature | null | undefined): Promise<boolean>;
export function verifyMultisig(
	entry: { sigs?: Signature[] },
	trustedKeys: string[],
	threshold: number
): Promise<boolean>;
export function verifyChain(
	entries: unknown[],
	options?: { trustedKeys?: string[]; threshold?: number }
): Promise<string[]>;
export function appendEntry(
	entries: unknown[],
	input: { kind: string; payload: unknown; keys: string[] }
): Promise<Record<string, unknown>>;
export function publicFromSecret(secretKey: string): Promise<string>;
export function pickBestChain(
	candidates: unknown[][],
	options?: { trustedKeys?: string[]; threshold?: number }
): Promise<{ chain: unknown[] | null; forks: unknown[][] }>;
export function opReturnHex(hexBytes: string): string;
