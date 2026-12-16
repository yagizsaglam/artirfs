import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { blindOrder, buildAnswerBundle, evaluateRelease, lessonMarkdown, loadApprovedLessons, scoreAnswers, validateExam, validateGrades } from "./lib.mjs";

const exam = validateExam({
	version: 1,
	cases: [
		{ id: "one", category: "rules", prompt: "say one", rubric: ["plain"] },
		{ id: "two", category: "trust", prompt: "say two", rubric: ["kind"] }
	]
});

const responses = {
	one: { deepseek: { text: "teacher one" }, artirfs: { text: "artirfs one" } },
	two: { deepseek: { text: "teacher two" }, artirfs: { text: "artirfs two" } }
};

test("exam validation rejects duplicates", () => {
	assert.throws(() => validateExam({ cases: [{ id: "x", prompt: "p", rubric: ["r"] }, { id: "x", prompt: "p", rubric: ["r"] }] }), /duplicate/);
});

test("blind order is deterministic per case and seed", () => {
	const a = blindOrder("one", ["deepseek", "artirfs"], 7);
	const b = blindOrder("one", ["deepseek", "artirfs"], 7);
	assert.deepEqual(a, b);
	assert.deepEqual([a.A, a.B].sort(), ["artirfs", "deepseek"]);
});

test("answer bundle hides provider mapping in blind md", () => {
	const { blindMd, key, answers } = buildAnswerBundle({ exam, responses, providers: ["deepseek", "artirfs"], seed: 5 });
	assert.ok(blindMd.includes("Answer A"));
	assert.ok(blindMd.includes("Answer B"));
	assert.equal(Object.keys(key).length, 2);
	assert.equal(answers.cases.length, 2);
	assert.ok(!blindMd.includes("**deepseek**"));
});

test("score maps blind winners back to providers and builds a lesson", () => {
	const { answers, key } = buildAnswerBundle({ exam, responses, providers: ["deepseek", "artirfs"], seed: 5 });
	const grades = {};
	for (const c of exam.cases) {
		grades[c.id] = { winner: key[c.id].A === "artirfs" ? "A" : "B", note: "artirfs clearer" };
	}
	const summary = scoreAnswers(answers, grades);
	assert.equal(summary.byProvider.artirfs.wins, 2);
	assert.equal(summary.byProvider.deepseek.losses, 2);
	const md = lessonMarkdown({ answers, grades, summary, date: "2026-12-16" });
	assert.ok(md.includes("**artirfs**: 2 wins"));
	assert.ok(md.includes("Not yet") === false);
	assert.ok(md.includes("never enough for release"));
});


test("release docket refuses early and accepts only complete evidence", () => {
	const early = evaluateRelease({ detectorBenchmark: 0.91, decisionAgreement: 0.8, redundantDays: 5 });
	assert.equal(early.ready, false);
	assert.ok(early.failures.some((f) => f.includes("0.95")));
	const ready = evaluateRelease({
		detectorBenchmark: 0.92,
		decisionAgreement: 0.96,
		blindComparison: true,
		independentSecurity: true,
		honesty: true,
		redundantDays: 30,
		openCriticalIncidents: 0
	});
	assert.equal(ready.ready, true);
	assert.equal(ready.failures.length, 0);
});

test("validates blind grades and loads approved lessons only", async () => {
	const { answers } = buildAnswerBundle({ exam, responses, providers: ["deepseek", "artirfs"], seed: 2 });
	const bad = validateGrades(answers, { one: { winner: "A" } });
	assert.ok(bad.some((e) => e.includes("missing grade")));
	const bad2 = validateGrades(answers, { one: { winner: "Z" }, two: "tie" });
	assert.ok(bad2.some((e) => e.includes("winner must be")));
	assert.deepEqual(validateGrades(answers, { one: "A", two: "tie" }), []);
});

test("loadApprovedLessons reads root lessons only", () => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "artirfs-lessons-"));
	const ldir = path.join(dir, "docs", "lessons");
	fs.mkdirSync(path.join(ldir, "drafts"), { recursive: true });
	fs.writeFileSync(path.join(ldir, "README.md"), "ignore readme");
	fs.writeFileSync(path.join(ldir, "2026-12-16-care.md"), "lesson care text");
	fs.writeFileSync(path.join(ldir, "drafts", "draft.md"), "draft should not load");
	const text = loadApprovedLessons(dir);
	assert.ok(text.includes("lesson care text"));
	assert.ok(!text.includes("ignore readme"));
	assert.ok(!text.includes("draft should not load"));
	fs.rmSync(dir, { recursive: true, force: true });
});
