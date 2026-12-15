export function ledgerDir(): string;

export function registerArtifact(input: {
	hash: string;
	kind: string;
	mime: string;
	claimedOrigin: string;
	uploader: string;
	keyPath: string;
	dir?: string;
}): Promise<{ seq: number; tip: string }>;
