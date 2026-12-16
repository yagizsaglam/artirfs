import { randomBytes, createHash } from "node:crypto";
import { existsSync, mkdirSync, writeFileSync, unlinkSync } from "node:fs";
import { join, dirname } from "node:path";
import { and, desc, eq, gte, inArray, sql } from "drizzle-orm";
import { json } from "@sveltejs/kit";
import { getAuth } from "#lib/server/auth";
import { enqueueArtifact } from "#lib/server/detector-queue";
import { getDb, schema } from "@artirfs/db";
import { ledgerDir, registerArtifact } from "@artirfs/ledger/register";
import { z } from "zod";
import { isFirstCircle, logSecurityEvent } from "#lib/server/security";

const KINDS = ["text", "image", "audio", "video", "file"] as const;
const CLAIMS = ["human", "unknown"] as const;
const MAX_BYTES = 10 * 1024 * 1024;
const MAX_PER_HOUR = 30;

const uploadSchema = z.object({
	kind: z.enum(KINDS),
	mime: z.string().min(1).max(128),
	claimedOrigin: z.enum(CLAIMS).default("unknown"),
	data: z.string().min(1)
});

function artifactsDir(): string {
	if (process.env.ARTIRFS_ARTIFACTS_DIR) return process.env.ARTIRFS_ARTIFACTS_DIR;
	return join(dirname(process.env.ARTIRFS_DB_URL ?? "data/artirfs.db"), "artifacts");
}

export const GET = async ({ url }) => {
	const db = getDb();
	const kind = url.searchParams.get("kind");
	const claim = url.searchParams.get("claim");
	const where = [];
	if (kind && (KINDS as readonly string[]).includes(kind)) where.push(eq(schema.artifact.kind, kind));
	if (claim && (CLAIMS as readonly string[]).includes(claim)) {
		where.push(eq(schema.artifact.claimedOrigin, claim));
	}

	const rows = await db
		.select({
			id: schema.artifact.id,
			sha256: schema.artifact.sha256,
			kind: schema.artifact.kind,
			mime: schema.artifact.mime,
			size: schema.artifact.size,
			claimedOrigin: schema.artifact.claimedOrigin,
			ledgerSeq: schema.artifact.ledgerSeq,
			createdAt: schema.artifact.createdAt,
			username: schema.user.username,
			displayName: schema.user.displayName
		})
		.from(schema.artifact)
		.innerJoin(schema.user, eq(schema.artifact.uploaderId, schema.user.id))
		.where(where.length > 0 ? and(...where) : undefined)
		.orderBy(desc(schema.artifact.createdAt))
		.limit(100);

	const ids = rows.map((r) => r.id);
	const verdictsByArtifact: Record<string, unknown[]> = {};
	if (ids.length > 0) {
		const verdicts = await db
			.select()
			.from(schema.artifactVerdict)
			.where(inArray(schema.artifactVerdict.artifactId, ids))
			.orderBy(desc(schema.artifactVerdict.createdAt));
		for (const v of verdicts) {
			(verdictsByArtifact[v.artifactId] ??= []).push(v);
		}
	}

	return json(rows.map((r) => ({ ...r, verdicts: verdictsByArtifact[r.id] ?? [] })));
};

export const POST = async ({ request }) => {
	const auth = getAuth();
	const session = await auth.api.getSession({ headers: request.headers });
	if (!session) return json({ error: "not signed in" }, { status: 401 });
	if (!session.user.emailVerified) {
		return json({ error: "verify your email first — check your inbox (and spam)" }, { status: 403 });
	}
	if (isFirstCircle()) {
		await logSecurityEvent({
			type: "artifact_blocked",
			severity: "medium",
			userId: session.user.id,
			path: "/api/artifacts",
			headers: request.headers,
			detail: "artifact upload attempted during first-circle preview"
		});
		return json({ error: "first circle preview: artifact uploads are paused — artirfs is only taught by people here" }, { status: 403 });
	}

	const rawBody = await request.json().catch(() => null);
	if (rawBody && typeof rawBody === "object" && (rawBody as { claimedOrigin?: unknown }).claimedOrigin === "ai") {
		await logSecurityEvent({
			type: "artifact_ai_claim",
			severity: "medium",
			userId: session.user.id,
			path: "/api/artifacts",
			headers: request.headers,
			detail: "AI-made artifact claim attempted"
		});
		return json({ error: "ai-made artifacts are not accepted — artirfs is taught by people only" }, { status: 403 });
	}
	const parsed = uploadSchema.safeParse(rawBody);
	if (!parsed.success) return json({ error: "invalid body" }, { status: 400 });

	const bytes = Buffer.from(parsed.data.data, "base64");
	if (bytes.length === 0) return json({ error: "empty data" }, { status: 400 });
	if (bytes.length > MAX_BYTES) return json({ error: "too large (max 10MB)" }, { status: 413 });

	const sha256 = createHash("sha256").update(bytes).digest("hex");
	const db = getDb();

	const existing = await db.query.artifact.findFirst({ where: eq(schema.artifact.sha256, sha256) });
	if (existing) {
		return json({ error: "identical content already registered", id: existing.id }, { status: 409 });
	}

	const oneHourAgo = new Date(Date.now() - 3_600_000);
	const recent = await db
		.select({ n: sql<number>`count(*)` })
		.from(schema.artifact)
		.where(and(eq(schema.artifact.uploaderId, session.user.id), gte(schema.artifact.createdAt, oneHourAgo)));
	if ((recent[0]?.n ?? 0) >= MAX_PER_HOUR) {
		await logSecurityEvent({
			type: "rate_limited",
			severity: "medium",
			userId: session.user.id,
			path: "/api/artifacts",
			headers: request.headers,
			detail: `artifact upload rate limit exceeded (${MAX_PER_HOUR}/hour)`
		});
		return json({ error: `rate limit: ${MAX_PER_HOUR} uploads per hour` }, { status: 429 });
	}

	const keyPath = join(dirname(ledgerDir()), "keys", "node.key");
	if (!existsSync(keyPath)) return json({ error: "this node has no signing key" }, { status: 503 });

	const reg = await registerArtifact({
		hash: sha256,
		kind: parsed.data.kind,
		mime: parsed.data.mime,
		claimedOrigin: parsed.data.claimedOrigin,
		uploader: session.user.id,
		keyPath
	});

	const id = randomBytes(12).toString("hex");
	try {
		await db.insert(schema.artifact).values({
			id,
			sha256,
			kind: parsed.data.kind,
			mime: parsed.data.mime,
			size: bytes.length,
			uploaderId: session.user.id,
			claimedOrigin: parsed.data.claimedOrigin,
			ledgerSeq: reg.seq,
			createdAt: new Date()
		});
	} catch (err) {
		console.error(`[artirfs] artifact DB insert failed after ledger seq ${reg.seq}: ${err}`);
		return json({ error: "storage failure (logged)" }, { status: 500 });
	}

	const dir = artifactsDir();
	mkdirSync(dir, { recursive: true });
	const file = join(dir, `${sha256}.bin`);
	if (!existsSync(file)) {
		try {
			writeFileSync(file, bytes);
		} catch (err) {
			await db.delete(schema.artifact).where(eq(schema.artifact.id, id));
			console.error(`[artirfs] artifact file write failed: ${err}`);
			return json({ error: "storage failure (rolled back)" }, { status: 500 });
		}
	}

	enqueueArtifact(id);

	return json({ id, sha256, ledgerSeq: reg.seq });
};
