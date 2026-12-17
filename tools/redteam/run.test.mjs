import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const RUN = path.join(HERE, "run.mjs");

test("redteam requires explicit --authorized", () => {
	const r = spawnSync(process.execPath, [RUN, "--target", "http://localhost:4173"], { encoding: "utf8" });
	assert.notEqual(r.status, 0);
	assert.match(r.stderr, /--authorized/);
});

test("redteam refuses non-local production without --allow-prod-readonly", () => {
	const r = spawnSync(process.execPath, [RUN, "--authorized", "--target", "https://example.com"], { encoding: "utf8" });
	assert.notEqual(r.status, 0);
	assert.match(r.stderr, /allow-prod-readonly/);
});

test("redteam refuses prod target running staging write/rate-limit suite", () => {
	const r = spawnSync(process.execPath, [RUN, "--authorized", "--allow-prod-readonly", "--suite", "staging", "--target", "https://artirfs.com"], { encoding: "utf8" });
	assert.notEqual(r.status, 0);
	assert.match(r.stderr, /only allow --suite prod-readonly/);
});

test("redteam allowlists only artirfs.com for non-local targets", () => {
	const r = spawnSync(process.execPath, [RUN, "--authorized", "--allow-prod-readonly", "--suite", "prod-readonly", "--target", "https://example.com"], { encoding: "utf8" });
	assert.notEqual(r.status, 0);
	assert.match(r.stderr, /own system only/);
});
