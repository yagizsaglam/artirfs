import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const TOOL = path.join(HERE, "questions.mjs");
const run = (args) => spawnSync(process.execPath, [TOOL, ...args], { encoding: "utf8" });

test("question queue CLI keeps open questions, accepts human answers, and validates storage", () => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "artirfs-questions-"));
	const file = path.join(dir, "questions.json");
	const added = run(["add", "--file", file, "--question", "What is a button?", "--context", "world seed"]);
	assert.equal(added.status, 0, added.stderr);
	const q = JSON.parse(added.stdout);
	assert.equal(q.status, "open");
	let list = run(["list", "--file", file, "--open"]);
	assert.equal(JSON.parse(list.stdout).length, 1);
	const answered = run(["answer", q.id, "--file", file, "--answer", "An interface control representing one action.", "--by", "Yagiz", "--certainty", "taught"]);
	assert.equal(answered.status, 0, answered.stderr);
	const done = JSON.parse(answered.stdout);
	assert.equal(done.status, "answered");
	assert.equal(done.source, "human");
	assert.equal(done.answeredBy, "Yagiz");
	list = run(["list", "--file", file, "--open"]);
	assert.equal(JSON.parse(list.stdout).length, 0);
	const valid = run(["validate", "--file", file]);
	assert.equal(valid.status, 0, valid.stderr);
	const bad = run(["answer", q.id, "--file", file, "--answer", "again", "--by", "Yagiz"]);
	assert.notEqual(bad.status, 0);
	const missingBy = run(["add", "--file", file, "--question", "Why?"]);
	assert.equal(missingBy.status, 0);
	const badAnswer = run(["answer", "q-2", "--file", file, "--answer", "x"]);
	assert.notEqual(badAnswer.status, 0);
	fs.rmSync(dir, { recursive: true, force: true });
});
