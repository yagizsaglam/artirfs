import { randomBytes } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { eq } from "drizzle-orm";
import { detect } from "@artirfs/detector";
import { getDb, schema } from "@artirfs/db";

let queue: string[] = [];
let running = false;
let started = false;

function artifactsDir(): string {
	if (process.env.ARTIRFS_ARTIFACTS_DIR) return process.env.ARTIRFS_ARTIFACTS_DIR;
	return join(dirname(process.env.ARTIRFS_DB_URL ?? "data/artirfs.db"), "artifacts");
}

export function enqueueArtifact(artifactId: string) {
	queue.push(artifactId);
	start();
}

function start() {
	if (started) return;
	started = true;
	const tick = async () => {
		if (running || queue.length === 0) {
			setTimeout(tick, 5000);
			return;
		}
		running = true;
		const id = queue.shift() as string;
		try {
			await analyze(id);
		} catch (err) {
			console.error(`[identify] analysis failed for ${id}: ${err}`);
		}
		running = false;
		setTimeout(tick, 2000);
	};
	setTimeout(tick, 5000);
}

async function analyze(artifactId: string) {
	const db = getDb();
	const art = await db.query.artifact.findFirst({ where: eq(schema.artifact.id, artifactId) });
	if (!art || art.kind !== "text") return;
	const file = join(artifactsDir(), `${art.sha256}.bin`);
	if (!existsSync(file)) return;
	const text = readFileSync(file, "utf8").slice(0, 20_000);
	if (!text.trim()) return;

	const verdict = await detect(text, {
		url: process.env.OLLAMA_URL,
		model: process.env.OLLAMA_MODEL,
		timeoutMs: 300_000
	});

	await db.insert(schema.artifactVerdict).values({
		id: randomBytes(8).toString("hex"),
		artifactId: art.id,
		detector: verdict.detector,
		aiScore: verdict.aiScore,
		modelGuess: verdict.modelGuess,
		evidence: JSON.stringify(verdict.evidence),
		createdAt: new Date()
	});
}
