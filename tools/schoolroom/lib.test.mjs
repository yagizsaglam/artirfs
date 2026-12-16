import { test } from "node:test";
import assert from "node:assert/strict";
import { blindOrder, buildAnswerBundle, evaluateRelease, lessonMarkdown, scoreAnswers, validateExam } from "./lib.mjs";

const exam = validateExam({
	version: 1,
	cases: [
		{ id: "one", category: "rules", prompt: "say one", rubric: ["plain"] },
		{ id: "two", category: "trust", prompt: "say two", rubric: ["kind"] }
	]
});

const responses = {
	one: { deepseek: { text: "teacher one" }, ollama: { text: "artirfs one" } },
	two: { deepseek: { text: "teacher two" }, ollama: { text: "artirfs two" } }
};

test("exam validation rejects duplicates", () => {
	assert.throws(() => validateExam({ cases: [{ id: "x", prompt: "p", rubric: ["r"] }, { id: "x", prompt: "p", rubric: ["r"] }] }), /duplicate/);
});

test("blind order is deterministic per case and seed", () => {
	const a = blindOrder("one", ["deepseek", "ollama"], 7);
	const b = blindOrder("one", ["deepseek", "ollama"], 7);
	assert.deepEqual(a, b);
	assert.deepEqual([a.A, a.B].sort(), ["deepseek", "ollama"]);
});

test("answer bundle hides provider mapping in blind md", () => {
	const { blindMd, key, answers } = buildAnswerBundle({ exam, responses, providers: ["deepseek", "ollama"], seed: 5 });
	assert.ok(blindMd.includes("Answer A"));
	assert.ok(blindMd.includes("Answer B"));
	assert.equal(Object.keys(key).length, 2);
	assert.equal(answers.cases.length, 2);
	assert.ok(!blindMd.includes("**deepseek**"));
});

test("score maps blind winners back to providers and builds a lesson", () => {
	const { answers, key } = buildAnswerBundle({ exam, responses, providers: ["deepseek", "ollama"], seed: 5 });
	const grades = {};
	for (const c of exam.cases) {
		grades[c.id] = { winner: key[c.id].A === "ollama" ? "A" : "B", note: "artirfs clearer" };
	}
	const summary = scoreAnswers(answers, grades);
	assert.equal(summary.byProvider.ollama.wins, 2);
	assert.equal(summary.byProvider.deepseek.losses, 2);
	const md = lessonMarkdown({ answers, grades, summary, date: "2026-12-16" });
	assert.ok(md.includes("**ollama**: 2 wins"));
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
