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
const queryText = flag("element") || flag("query");
if (!queryText) {
	console.error("usage: trace-home.mjs --element 'Legal' [--kind control|landmark|heading] [--page path] [--code path] [--json]");
	process.exit(1);
}
const pageFile = path.resolve(flag("page", path.join(ROOT, "data", "reading", "home.page.json")));
const codeFile = path.resolve(flag("code", path.join(ROOT, "data", "reading", "home.code.json")));
if (!fs.existsSync(pageFile)) {
	console.error(`trace-home: missing page model ${pageFile} (run read-home.mjs first)`);
	process.exit(1);
}
const page = JSON.parse(fs.readFileSync(pageFile, "utf8"));
const code = fs.existsSync(codeFile) ? JSON.parse(fs.readFileSync(codeFile, "utf8")) : { files: [] };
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
const query = flag("kind") ? { text: queryText, tag: flag("kind") === "tag" ? queryText : undefined } : { text: queryText };
let trace = traceReadingElement(page, sources, query);
if (flag("kind")) {
	const kinds = flag("kind").split(",").map((k) => k.trim()).filter(Boolean);
	const filtered = trace.visual.matches.filter((m) => kinds.includes(m.kind));
	trace = {
		...trace,
		visual: {
			...trace.visual,
			matches: filtered,
			status: filtered.length === 0 ? "unknown" : filtered.length === 1 ? "found" : "ambiguous"
		}
	};
	if (filtered.length === 0) trace = { ...trace, status: "unknown", question: `I did not observe a ${kinds.join("/")} matching "${queryText}".` };
	else if (filtered.length === 1) trace = { ...trace, status: "found", question: null };
	else trace = { ...trace, status: "ambiguous", question: `I observed ${filtered.length} ${kinds.join("/")} elements matching "${queryText}". Which one do you mean?` };
}
if (args.includes("--json")) {
	console.log(JSON.stringify(trace, null, 2));
} else {
	console.log(`\nquery: ${queryText} (observed, read-only)`);
	console.log(`visual: ${trace.visual.status}${trace.visual.matches.length ? " — " + trace.visual.matches.map((m) => `${m.kind} ${m.tag} \"${m.label}\"${m.href ? ` → ${m.href}` : ""}`).join("; ") : ""}`);
	if (trace.observedDestinations.length) console.log(`observed destinations: ${trace.observedDestinations.map((d) => `${d.label} → ${d.href}`).join(", ")}`);
	console.log(`source hits: ${trace.sourceHits.length}`);
	for (const h of trace.sourceHits.slice(0, 10)) console.log(`  ${h.file}:${h.line} — ${h.text}`);
	console.log(`handler/destination bindings: ${trace.handlerBindings.length}`);
	for (const b of trace.handlerBindings.slice(0, 10)) console.log(`  ${b.file}:${b.line} — ${b.text}`);
	if (trace.observedInteractions.length) {
		console.log(`observed interactions: ${trace.observedInteractions.map((i) => i.name).join(", ")}`);
		for (const it of trace.observedInteractions) {
			console.log(`  ${it.name} on ${it.selector}: ${JSON.stringify(it.before)} → ${JSON.stringify(it.after)}`);
		}
	}
	if (trace.question) console.log(`question: ${trace.question}`);
	console.log(`note: ${trace.note}`);
}
