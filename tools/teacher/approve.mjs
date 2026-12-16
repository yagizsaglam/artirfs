#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../..");
const draftsDir = path.join(ROOT, "docs", "lessons", "drafts");
const lessonsDir = path.join(ROOT, "docs", "lessons");

const rel = process.argv[2];
if (!rel) {
	console.error("usage: approve.mjs <draft.md>");
	process.exit(1);
}
const source = path.resolve(ROOT, rel);
const relToDrafts = path.relative(draftsDir, source);
if (relToDrafts.startsWith("..") || path.isAbsolute(relToDrafts)) {
	console.error("approve: draft must be inside docs/lessons/drafts/");
	process.exit(1);
}
if (!fs.existsSync(source)) {
	console.error(`approve: draft not found: ${rel}`);
	process.exit(1);
}
const target = path.join(lessonsDir, path.basename(source));
if (fs.existsSync(target) && !process.argv.includes("--force")) {
	console.error(`approve: ${path.relative(ROOT, target)} already exists (use --force to overwrite)`);
	process.exit(1);
}
const body = fs.readFileSync(source, "utf8");
const note = "*Approved by the creator for artirfs's teaching — human-approved lesson.*";
const withNote = body.includes(note) ? body : body.replace(/\n\n/, `\n\n${note}\n\n`);
fs.mkdirSync(lessonsDir, { recursive: true });
fs.writeFileSync(target, withNote);
fs.unlinkSync(source);
console.log(`approved: ${path.relative(ROOT, target)} — artirfs may now learn it in the next mind digest`);
