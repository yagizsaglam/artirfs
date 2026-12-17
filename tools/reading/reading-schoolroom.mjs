#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { traceReadingElement } from "../../packages/core/src/reading.ts";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../..");
const args = process.argv.slice(2);
const flag = (name, fallback = "") => {
	const i = args.indexOf(`--${name}`);
	return i === -1 ? fallback : args[i + 1] ?? fallback;
};
const dir = path.resolve(flag("dir", path.join(ROOT, "data", "reading")));
const outFile = flag("out");
const pageFile = path.join(dir, "home.page.json");
const codeFile = path.join(dir, "home.code.json");
if (!fs.existsSync(pageFile) || !fs.existsSync(codeFile)) {
	console.error(`reading-schoolroom: need home.page.json and home.code.json in ${dir} (run read-home.mjs first)`);
	process.exit(1);
}
const page = JSON.parse(fs.readFileSync(pageFile, "utf8"));
const code = JSON.parse(fs.readFileSync(codeFile, "utf8"));
const sources = [];
for (const file of code.files ?? []) {
	const rel = typeof file === "string" ? file : file.path;
	if (!rel || !rel.startsWith("apps/web/src/")) continue;
	const abs = path.resolve(ROOT, rel);
	if (!abs.startsWith(path.join(ROOT, "apps", "web", "src") + path.sep)) continue;
	try {
		sources.push({ path: rel, text: fs.readFileSync(abs, "utf8") });
	} catch {
		/* skip */
	}
}

const cases = [
	{
		id: "legal-link",
		query: "Legal",
		check: (t) => t.status === "found" && t.observedDestinations.some((d) => d.href === "/legal") && t.handlerBindings.some((b) => b.text.includes('href="/legal"')),
		expect: 'found control link Legal → /legal with href binding'
	},
	{
		id: "talk-ambiguous",
		query: "talk",
		check: (t) => t.status === "ambiguous" && Boolean(t.question),
		expect: "ambiguous form/textarea, asks which one"
	},
	{
		id: "talk-textarea-focus",
		query: { tag: "textarea" },
		check: (t) => t.status === "found" && t.observedInteractions.some((i) => i.name === "focus"),
		expect: "found textarea + observed focus interaction"
	},
	{
		id: "unknown-element",
		query: "not-a-real-control",
		check: (t) => t.status === "unknown" && Boolean(t.question),
		expect: "unknown + question, no invented element"
	},
	{
		id: "cause-not-claimed",
		query: { tag: "textarea" },
		check: (t) => t.note.includes("does not prove"),
		expect: "handler lines are candidates, not proven causes"
	}
];

const results = cases.map((c) => {
	const trace = traceReadingElement(page, sources, c.query);
	let passed = false;
	let error = "";
	try {
		passed = Boolean(c.check(trace));
	} catch (err) {
		error = err instanceof Error ? err.message : String(err);
	}
	return { id: c.id, expect: c.expect, passed, error, status: trace.status, question: trace.question };
});
const passed = results.filter((r) => r.passed).length;
const report = {
	at: new Date().toISOString(),
	dir,
	cases: results.length,
	passed,
	failed: results.length - passed,
	results
};
const md = [
	`# reading schoolroom — ${report.at}`,
	"",
	`- source: ${dir}`,
	`- passed: ${report.passed}/${report.cases}`,
	"",
	...results.map((r) => `- ${r.passed ? "PASS" : "FAIL"} **${r.id}** → ${r.status} — expected: ${r.expect}${r.question ? ` · question: ${r.question}` : ""}${r.error ? ` — ${r.error}` : ""}`),
	""
].join("\n");
if (outFile) {
	fs.mkdirSync(path.dirname(path.resolve(outFile)), { recursive: true });
	fs.writeFileSync(outFile, md);
	console.log(`wrote ${outFile}`);
}
console.log(md);
process.exitCode = report.failed === 0 ? 0 : 1;
