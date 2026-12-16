import { existsSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { json } from "@sveltejs/kit";

function artifactsDir(): string {
	if (process.env.ARTIRFS_ARTIFACTS_DIR) return process.env.ARTIRFS_ARTIFACTS_DIR;
	return join(dirname(process.env.ARTIRFS_DB_URL ?? "data/artirfs.db"), "artifacts");
}

export const GET = async ({ params }) => {
	const sha = params.sha256 ?? "";
	if (!/^[a-f0-9]{64}$/.test(sha)) return json({ error: "invalid sha256" }, { status: 400 });
	const file = join(artifactsDir(), `${sha}.bin`);
	if (!existsSync(file)) return json({ error: "blob not found" }, { status: 404 });
	const bytes = readFileSync(file);
	return new Response(new Uint8Array(bytes), {
		status: 200,
		headers: {
			"Content-Type": "application/octet-stream",
			"Content-Length": String(bytes.length),
			"Cache-Control": "public, max-age=31536000, immutable",
			"X-Artirfs-Sha256": sha
		}
	});
};
