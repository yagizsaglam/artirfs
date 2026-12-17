#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { findSourceMatches, findVisualElements, describePageModel } from "../../packages/core/src/reading.ts";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../..");

const args = process.argv.slice(2);
const flag = (name, fallback = "") => {
	const i = args.indexOf(`--${name}`);
	return i === -1 ? fallback : args[i + 1] ?? fallback;
};
const queryText = flag("element") || flag("query");
const codeFile = path.resolve(flag("code", path.join(ROOT, "data", "reading", "home.code.json")));
const pageFile = path.resolve(flag("page", path.join(ROOT, "data", "reading", "home.page.json")));

if (!queryText) {
	console.error("usage: ask-home.mjs --element 'talk' [--kind control|landmark|heading] [--code path] [--page path]");
	process.exit(1);
}
if (!fs.existsSync(pageFile)) {
	console.error(`ask-home: missing page model: ${pageFile} (run read-home.mjs first)`);
	process.exit(1);
}

const page = JSON.parse(fs.readFileSync(pageFile, "utf8"));
const code = fs.existsSync(codeFile) ? JSON.parse(fs.readFileSync(codeFile, "utf8")) : { files: [] };
const query = { text: queryText, ...(flag("kind") ? {} : {}) };
let visual = findVisualElements(page, query);
if (flag("kind")) {
	const kinds = flag("kind")
		.split(",")
		.map((k) => k.trim())
		.filter(Boolean);
	visual = { ...visual, matches: visual.matches.filter((m) => kinds.includes(m.kind)) };
	if (visual.matches.length === 0) {
		visual.status = "unknown";
		visual.question = `I did not observe a ${kinds.join("/")} matching "${queryText}".`;
	} else if (visual.matches.length === 1) {
		visual.status = "found";
		visual.question = null;
	} else {
		visual.status = "ambiguous";
		visual.question = `I observed ${visual.matches.length} ${kinds.join("/")} elements matching "${queryText}". Which one do you mean?`;
	}
}

const sources = [];
for (const file of code.files ?? []) {
	const rel = typeof file === "string" ? file : file.path;
	if (!rel || !rel.startsWith("apps/web/src/")) continue;
	const abs = path.resolve(ROOT, rel);
	if (!abs.startsWith(path.join(ROOT, "apps", "web", "src") + path.sep)) continue;
	try {
		sources.push({ path: rel, text: fs.readFileSync(abs, "utf8") });
	} catch {
		/* skip unreadable */
	}
}
const sourceHits = findSourceMatches(sources, queryText, { maxHits: 25, contextChars: 120 });

const result = {
	query: queryText,
	readOnly: true,
	certainty: "observed",
	page: describePageModel(page),
	visual,
	sourceHits,
	note:
		"This is a factual observation of the rendered page and source text. It does not yet trace event handlers or prove what clicking does; those need separate reading/human teaching.",
	question:
		visual.status === "ambiguous"
			? visual.question
			: visual.status === "unknown"
				? visual.question
				: sourceHits.length === 0
					? `I observed the element but did not find "${queryText}" in the reachable source files. Which file should I read?`
					: null
};

if (args.includes("--json")) {
	console.log(JSON.stringify(result, null, 2));
} else {
	console.log(`\nquery: ${queryText} (observed, read-only)`);
	console.log(`visual: ${visual.status}${visual.matches.length ? " — " + visual.matches.map((m) => `${m.kind} ${m.tag} \"${m.label}\" at (${m.rect.x}, ${m.rect.y}) ${m.rect.width}×${m.rect.height}`).join("; ") : ""}`);
	if (sourceHits.length) {
		console.log(`source hits: ${sourceHits.length}`);
		for (const hit of sourceHits.slice(0, 12)) console.log(`  ${hit.file}:${hit.line} — ${hit.text}`);
	} else {
		console.log("source hits: none");
	}
	if (result.question) console.log(`question: ${result.question}`);
}
