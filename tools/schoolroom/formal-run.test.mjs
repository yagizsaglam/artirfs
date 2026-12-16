import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { JUDGMENT_OPTIONS } from "../../packages/core/src/judge.ts";
import { runFormalExam } from "./formal-run.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const exam = JSON.parse(fs.readFileSync(path.join(HERE, "formal-exam.json"), "utf8"));

test("formal judgment schoolroom passes all cases and covers all judgment options", () => {
	const { report, markdown } = runFormalExam(exam);
	assert.equal(report.failed, 0);
	assert.equal(report.passed, exam.cases.length);
	for (const option of JUDGMENT_OPTIONS) {
		assert.ok((report.byDecision[option] ?? 0) > 0, `missing decision option ${option}`);
	}
	assert.ok(markdown.includes("passed:"));
	assert.ok(report.results.every((r) => r.rewardForSolving === false));
});

test("formal schoolroom catches a wrong expectation", () => {
	const broken = structuredClone(exam);
	broken.cases[0].expect.decision = "DONT_SOLVE";
	const { report } = runFormalExam(broken);
	assert.equal(report.failed, 1);
	assert.equal(report.results[0].passed, false);
});
