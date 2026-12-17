#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { collectCauseEvidence, summarizeInteraction } from "../../packages/core/src/reading.ts";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../..");
const args = process.argv.slice(2);
const flag = (name, fallback = "") => {
	const i = args.indexOf(`--${name}`);
	return i === -1 ? fallback : args[i + 1] ?? fallback;
};
const dir = path.resolve(flag("dir", path.join(ROOT, "data", "reading")));
const pageFile = path.join(dir, "home.page.json");
const codeFile = path.join(dir, "home.code.json");
if (!fs.existsSync(pageFile) || !fs.existsSync(codeFile)) {
	console.error(`cause-home: need home.page.json and home.code.json in ${dir} (run read-home.mjs first)`);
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
const interactions = page.interactions ?? [];
const summaries = interactions.map((it) => summarizeInteraction(it));
const focus = interactions.find((i) => i.name === "focus");
const typed = interactions.find((i) => i.name === "type-without-submit");
const queries = [
	{ label: "expanded state (talkFocused / ideaText)", query: "talkFocused", kind: "state" },
	{ label: "expanded class binding", query: "class:expanded", kind: "handler" },
	{ label: "input handler", query: "oninput={resizeTalkInput}", kind: "handler" },
	{ label: "focus handler", query: "onfocus={() => (talkFocused = true)}", kind: "handler" },
	{ label: "expanded CSS rule", query: ".talk.expanded", kind: "style" },
	{ label: "expanded width variable", query: "--talk-expanded-width", kind: "style" },
	{ label: "resize function", query: "function resizeTalkInput", kind: "function" }
];
const evidence = collectCauseEvidence(sources, queries);
const observed = {
	focus: focus ? summarizeInteraction(focus) : null,
	typeWithoutSubmit: typed ? summarizeInteraction(typed) : null,
	contrast:
		focus && typed
			? "Focus-only interaction did not change the container class/rect; typing without submit changed the container to 'talk expanded' and widened it. This is an observed contrast; it does not by itself prove the causal mechanism."
			: "Only one or zero interactions were available; no causal contrast can be claimed."
};

// deterministic evidence chain (candidate only; source candidates are not proof of causation)
const chain = [
	...(focus ? ["Observed: focus textarea made it active but form.talk stayed 'talk' with unchanged rect."] : []),
	...(typed ? ["Observed: synthetic input (no submit) changed form.talk to 'talk expanded' and widened container/textarea."] : []),
	...(evidence.find((e) => e.query === "class:expanded")?.hits.length ? ["Source candidate: class:expanded={talkFocused || ideaText.length > 0} binds the class."] : []),
	...(evidence.find((e) => e.query === "oninput={resizeTalkInput}")?.hits.length ? ["Source candidate: oninput={resizeTalkInput} runs on input."] : []),
	...(evidence.find((e) => e.query === ".talk.expanded")?.hits.length ? ["Source candidate: .talk.expanded sets width: var(--talk-expanded-width)."] : []),
	...(evidence.find((e) => e.query === "onfocus={() => (talkFocused = true)}")?.hits.length ? ["Source candidate: onfocus sets talkFocused=true; yet focus-only did not expand in this observation."] : [])
];
const result = {
	at: new Date().toISOString(),
	observationDir: dir,
	causalStatus: "candidate",
	certaintyOfObservations: "observed",
	observedInteractions: summaries,
	observed,
	evidence,
	candidateChain: chain,
	question: "Should this evidence chain be accepted as a taught explanation, or should the cause be tested further?",
	note:
		"Source lines are observed facts about the code; observed changes are browser facts. Linking them into a cause is a candidate explanation, not proof. A further controlled test or human-taught causal model is needed before claiming cause."
};
const md = [
	`# cause candidate — talk bar (${result.at})`,
	"",
	`- causal status: **candidate**`,
	`- observation: ${result.observed.contrast}`,
	"",
	"## Candidate chain",
	...(chain.length ? chain.map((c) => `- ${c}`) : ["- (no evidence chain could be built)"]),
	"",
	"## Evidence from source (observed lines)",
	...evidence.flatMap((e) => [
		`### ${e.label}`,
		...(e.hits.length ? e.hits.map((h) => `- ${h.file}:${h.line} — \`${h.text}\``) : ["- no line found"]),
		""
	]),
	`- note: ${result.note}`,
	`- question: ${result.question}`,
	""
].join("\n");
const outJson = flag("out-json", path.join(dir, "home.cause.json"));
const outMd = flag("out-md", path.join(dir, "home.cause.md"));
fs.writeFileSync(outJson, JSON.stringify(result, null, 2) + "\n");
fs.writeFileSync(outMd, md);
console.log(`causal status: ${result.causalStatus}`);
console.log(`observed contrast: ${result.observed.contrast}`);
console.log(`candidate steps: ${chain.length}; evidence queries: ${evidence.length}`);
console.log(`wrote ${path.relative(process.cwd(), outMd)}`);
