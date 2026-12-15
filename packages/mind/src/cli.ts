#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { buildDigest } from "./digest.ts";
import { reflect } from "./reflect.ts";

function findRepoRoot(start: string): string {
	let dir = path.resolve(start);
	for (;;) {
		if (fs.existsSync(path.join(dir, "pnpm-workspace.yaml"))) return dir;
		const parent = path.dirname(dir);
		if (parent === dir) throw new Error("not inside the artirfs repo");
		dir = parent;
	}
}

const [cmd, ...rest] = process.argv.slice(2);

function argValue(flag: string): string {
	const i = rest.indexOf(flag);
	if (i === -1) throw new Error(`missing ${flag}`);
	return rest[i + 1];
}

const ROOT = findRepoRoot(process.cwd());

if (cmd === "digest") {
	console.log(buildDigest(ROOT));
} else if (cmd === "reflect") {
	const key = rest.includes("--key") ? argValue("--key") : path.join(ROOT, "keys", "node.key");
	const keyPath = path.isAbsolute(key) ? key : path.join(ROOT, key);
	if (!fs.existsSync(keyPath)) throw new Error(`key not found: ${keyPath}`);
	const result = await reflect(ROOT, keyPath);
	console.log(`reflection appended seq ${result.seq}, tip ${result.tip.slice(0, 12)}`);
	console.log(result.markdown);
} else {
	console.error("usage: mind digest | mind reflect [--key <file>]");
	process.exit(1);
}
