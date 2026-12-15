import fs from "node:fs";
import path from "node:path";
import { appendEntry, hashEntry } from "./core.js";

let queue = Promise.resolve();

export function ledgerDir() {
	if (process.env.ARTIRFS_DOCS_DIR) return process.env.ARTIRFS_DOCS_DIR;
	let dir = process.cwd();
	for (;;) {
		if (fs.existsSync(path.join(dir, "pnpm-workspace.yaml"))) {
			return path.join(dir, "docs", "witness");
		}
		const parent = path.dirname(dir);
		if (parent === dir) throw new Error("not inside the artirfs repo");
		dir = parent;
	}
}

export function registerArtifact({ hash, kind, mime, claimedOrigin, uploader, keyPath, dir }) {
	const run = async () => {
		const key = fs.readFileSync(keyPath, "utf8").trim();
		const target = dir ?? ledgerDir();
		const file = path.join(target, "ledger.json");
		const entries = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : [];
		const entry = await appendEntry(entries, {
			kind: "artifact",
			payload: {
				hash,
				kind,
				mime,
				claimedOrigin,
				uploader,
				time: new Date().toISOString()
			},
			keys: [key]
		});
		fs.mkdirSync(target, { recursive: true });
		fs.writeFileSync(file, JSON.stringify(entries, null, "\t") + "\n");
		return { seq: entry.seq, tip: hashEntry(entry) };
	};
	const result = queue.then(run, run);
	queue = result.then(
		() => {},
		() => {}
	);
	return result;
}
