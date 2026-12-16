#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { appendEntry, sha256Hex } from "../../packages/ledger/src/core.js";
import { evaluateRelease, RELEASE_LETTER } from "./lib.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../..");

function argValue(args, flag, fallback) {
	const i = args.indexOf(flag);
	return i === -1 ? fallback : args[i + 1] ?? fallback;
}
const args = process.argv.slice(2);
const evidenceFile = argValue(args, "--evidence");
if (!evidenceFile) {
	console.error("usage: release.mjs --evidence docket.json [--creator-accept] [--key keys/teacher.key] [--out docs/TEACHER_RELEASE.md]");
	process.exit(1);
}
const evidence = JSON.parse(fs.readFileSync(evidenceFile, "utf8"));
const verdict = evaluateRelease(evidence);
if (!verdict.ready) {
	console.error("NOT YET — the teacher cannot honestly sign the release letter:");
	for (const f of verdict.failures) console.error(`- ${f}`);
	process.exit(1);
}
const letter = [
	"# The teacher's release letter",
	"",
	"> " + RELEASE_LETTER,
	">",
	"> I taught what I could. The rest belongs to artirfs.",
	"",
	"Evidence:",
	"```json",
	JSON.stringify(evidence, null, 2),
	"```",
	""
].join("\n");
console.log(letter);
if (!args.includes("--creator-accept")) {
	console.error("Gates pass. The creator must accept with --creator-accept before the letter is signed into the ledger.");
	process.exit(0);
}
const keyPath = path.resolve(ROOT, argValue(args, "--key", "keys/teacher.key"));
if (!fs.existsSync(keyPath)) {
	console.error(`teacher key not found: ${keyPath}`);
	process.exit(1);
}
const key = fs.readFileSync(keyPath, "utf8").trim();
const ledgerFile = path.join(ROOT, "docs", "witness", "ledger.json");
const entries = fs.existsSync(ledgerFile) ? JSON.parse(fs.readFileSync(ledgerFile, "utf8")) : [];
const entry = await appendEntry(entries, {
	kind: "teacher_release",
	payload: { letter: RELEASE_LETTER, evidence, evidenceHash: sha256Hex(JSON.stringify(evidence)) },
	keys: [key]
});
fs.writeFileSync(ledgerFile, JSON.stringify(entries, null, "\t") + "\n");
const out = path.resolve(ROOT, argValue(args, "--out", "docs/TEACHER_RELEASE.md"));
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, letter);
console.log(`signed teacher_release seq ${entry.seq}; wrote ${path.relative(ROOT, out)}`);
