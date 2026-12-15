import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { json } from "@sveltejs/kit";

function witnessDir(): string {
	return process.env.ARTIRFS_DOCS_DIR ?? join(process.cwd(), "docs", "witness");
}

export const GET = async () => {
	const file = join(witnessDir(), "ledger.json");
	if (!existsSync(file)) return json({ error: "no ledger on this node" }, { status: 404 });
	return json(JSON.parse(readFileSync(file, "utf8")), {
		headers: { "Cache-Control": "no-store" }
	});
};
