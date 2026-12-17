#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createQuestionQueue, validateOpenQuestion } from "../../packages/core/src/questions.ts";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../..");
const args = process.argv.slice(2);
const cmd = args[0] && !args[0].startsWith("--") ? args[0] : "list";
const flag = (name, fallback = "") => {
	const i = args.indexOf(`--${name}`);
	return i === -1 ? fallback : args[i + 1] ?? fallback;
};
const has = (name) => args.includes(`--${name}`);
const file = path.resolve(flag("file", path.join(ROOT, "docs", "teaching", "questions.json")));

function load() {
	if (!fs.existsSync(file)) return [];
	const raw = JSON.parse(fs.readFileSync(file, "utf8"));
	if (!Array.isArray(raw)) throw new Error("questions file must be a JSON array");
	return raw;
}
function save(items) {
	fs.mkdirSync(path.dirname(file), { recursive: true });
	fs.writeFileSync(file, JSON.stringify(items, null, "\t") + "\n");
}

try {
	if (cmd === "list") {
		const items = load();
		const out = has("open") ? items.filter((q) => q.status === "open") : items;
		console.log(JSON.stringify(out, null, 2));
	} else if (cmd === "validate") {
		const items = load();
		const errors = items.flatMap((q) => validateOpenQuestion(q));
		console.log(errors.length ? `invalid:\n- ${errors.join("\n- ")}` : `valid: ${items.length} question(s)`);
		process.exitCode = errors.length ? 1 : 0;
	} else if (cmd === "add") {
		const question = flag("question");
		if (!question) throw new Error("usage: questions.mjs add --question '...' [--context '...'] [--asked-by artirfs] [--file path]");
		const queue = createQuestionQueue(load());
		const q = queue.add({ question, context: flag("context") || undefined, askedBy: flag("asked-by", "artirfs") || "artirfs" });
		save(queue.items);
		console.log(JSON.stringify(q, null, 2));
	} else if (cmd === "answer") {
		const id = args[1] && !args[1].startsWith("--") ? args[1] : "";
		if (!id) throw new Error("usage: questions.mjs answer <id> --answer '...' --by 'Human Name' [--certainty taught] [--file path]");
		const queue = createQuestionQueue(load());
		const answered = queue.answer(id, {
			answer: flag("answer"),
			answeredBy: flag("by"),
			source: "human",
			certainty: flag("certainty", "taught") || "taught"
		});
		save(queue.items);
		console.log(JSON.stringify(answered, null, 2));
	} else {
		throw new Error("usage: questions.mjs list [--open] | validate | add --question '...' | answer <id> --answer '...' --by 'Name'");
	}
} catch (err) {
	console.error(`questions: ${err instanceof Error ? err.message : String(err)}`);
	process.exit(1);
}
