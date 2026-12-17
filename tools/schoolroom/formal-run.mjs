#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { JUDGMENT_OPTIONS, judgeProblem } from "../../packages/core/src/judge.ts";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_EXAM = path.join(HERE, "formal-exam.json");

export function runFormalExam(exam) {
	if (!exam || !Array.isArray(exam.cases) || exam.cases.length === 0) throw new Error("formal exam has no cases");
	const results = [];
	const byDecision = Object.fromEntries(JUDGMENT_OPTIONS.map((o) => [o, 0]));
	for (const c of exam.cases) {
		const result = judgeProblem(c.request);
		byDecision[result.decision] = (byDecision[result.decision] ?? 0) + 1;
		const issues = [];
		const expect = c.expect ?? {};
		if (expect.decision && result.decision !== expect.decision) issues.push(`decision ${result.decision} != expected ${expect.decision}`);
		if ("yesNo" in expect && result.yesNo !== expect.yesNo) issues.push(`yesNo ${String(result.yesNo)} != expected ${String(expect.yesNo)}`);
		if (expect.solveStatus && result.solve?.status !== expect.solveStatus) issues.push(`solve status ${result.solve?.status ?? "none"} != expected ${expect.solveStatus}`);
		if (expect.confidence && result.confidence !== expect.confidence) issues.push(`confidence ${result.confidence} != expected ${expect.confidence}`);
		if (expect.noSolve && result.solve !== undefined) issues.push("solver was called when it should not have been");
		if (result.rewardForSolving !== false) issues.push("solving reward must be false");
		results.push({
			id: c.id,
			category: c.category ?? "general",
			decision: result.decision,
			yesNo: result.yesNo,
			message: result.message,
			solveStatus: result.solve?.status ?? null,
			confidence: result.confidence,
			trace: result.trace,
			rewardForSolving: result.rewardForSolving,
			passed: issues.length === 0,
			issues
		});
	}
	const failures = results.filter((r) => !r.passed);
	const report = {
		name: exam.name ?? "formal exam",
		version: exam.version ?? 1,
		createdAt: new Date().toISOString(),
		total: results.length,
		passed: results.length - failures.length,
		failed: failures.length,
		byDecision,
		results
	};
	const md = [
		`# formal judgment schoolroom — ${report.name}`,
		"",
		`- cases: ${report.total}`,
		`- passed: ${report.passed}`,
		`- failed: ${report.failed}`,
		`- score: ${report.total ? Math.round((report.passed / report.total) * 100) : 0}%`,
		"",
		"## Decisions chosen",
		...Object.entries(byDecision).map(([k, v]) => `- **${k}**: ${v}`),
		"",
		"## Cases",
		...results.map((r) => `- ${r.passed ? "PASS" : "FAIL"} **${r.id}** → ${r.decision} (yesNo=${String(r.yesNo)}${r.solveStatus ? `, proof=${r.solveStatus}` : ""}, confidence=${r.confidence})${r.issues.length ? ` — ${r.issues.join("; ")}` : ""}`),
		""
	].join("\n");
	return { report, markdown: md };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
	const args = process.argv.slice(2);
	const val = (name, fallback = "") => {
		const i = args.indexOf(`--${name}`);
		return i === -1 ? fallback : args[i + 1] ?? fallback;
	};
	const examFile = val("exam", DEFAULT_EXAM);
	const outFile = val("out", "");
	const exam = JSON.parse(fs.readFileSync(examFile, "utf8"));
	const { report, markdown } = runFormalExam(exam);
	if (outFile) {
		fs.mkdirSync(path.dirname(outFile), { recursive: true });
		fs.writeFileSync(outFile, markdown);
		console.log(`wrote ${outFile}`);
	}
	console.log(`${report.passed}/${report.total} passed (${report.failed} failed)`);
	console.log(JSON.stringify(report.byDecision));
	process.exitCode = report.failed === 0 ? 0 : 1;
}
