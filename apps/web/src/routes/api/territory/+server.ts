import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { json } from "@sveltejs/kit";

function findTerritory(): string | null {
	const candidates = [
		process.env.ARTIRFS_TERRITORY_FILE,
		path.resolve(process.cwd(), "../../territory.json"),
		path.resolve(process.cwd(), "../territory.json"),
		path.resolve(process.cwd(), "territory.json")
	].filter((p): p is string => Boolean(p));
	return candidates.find((p) => existsSync(p)) ?? null;
}

export const GET = async () => {
	const file = findTerritory();
	if (!file) return json({ error: "territory manifest not found" }, { status: 404 });
	try {
		const raw = readFileSync(file);
		const sha256 = createHash("sha256").update(raw).digest("hex");
		const hashFile = path.join(path.dirname(file), "territory.sha256");
		const expected = existsSync(hashFile) ? readFileSync(hashFile, "utf8").trim().split(/\s+/)[0] : null;
		const manifest = JSON.parse(raw.toString("utf8"));
		return json(
			{ valid: expected === sha256, sha256, expected, manifest },
			{ headers: { "Cache-Control": "no-store" } }
		);
	} catch (err) {
		return json({ error: err instanceof Error ? err.message : "cannot read territory" }, { status: 500 });
	}
};
