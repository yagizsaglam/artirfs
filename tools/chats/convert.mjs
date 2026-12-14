#!/usr/bin/env node
import { readFileSync, writeFileSync } from "node:fs";

const args = process.argv.slice(2);
if (args.length < 2) {
	console.error("usage: convert.mjs <session.json> <out.md>");
	process.exit(1);
}

const [inFile, outFile] = args;

const REDACTIONS = [
	[/key claude dont read its inside the txt file/gi, "[redacted filename]"],
	[/"key claude" file/gi, "[redacted filename]"],
	[/the "key claude[^"]*" filename/gi, "[redacted filename]"],
	[/artirfs-secure-pass-1/g, "[redacted dev password]"]
];

const redact = (s) => {
	for (const [re, sub] of REDACTIONS) s = s.replace(re, sub);
	return s;
};

const session = JSON.parse(readFileSync(inFile, "utf8"));
const info = session.info ?? {};
const title = info.title ?? "untitled";
const created = new Date(info.time?.created ?? Date.now()).toISOString().slice(0, 10);

const lines = [];
lines.push(`# ${title}`);
lines.push("");
lines.push(`- Session: \`${info.id ?? "?"}\` (agent: ${info.agent ?? "?"}, model: ${info.model?.id ?? "?"})`);
lines.push(`- Directory: \`${info.directory ?? "?"}\``);
lines.push(`- Built with DeepSeek with Yagiz`);
lines.push(`- Exported ${new Date().toISOString()}`);
lines.push("");

let stepNote = null;

for (const msg of session.messages ?? []) {
	const role = msg.info?.role;
	const parts = msg.parts ?? [];
	const time = new Date(msg.info?.time?.created ?? 0).toISOString().slice(0, 19).replace("T", " ");

	if (role === "user") {
		const texts = parts.filter((p) => p.type === "text").map((p) => redact(p.text ?? ""));
		const imgs = parts.filter((p) => p.type === "image" || p.type === "file");
		if (imgs.length) lines.push(`> *[user attached ${imgs.length} file(s)]*`);
		if (texts.length) {
			lines.push(`## You (${time})`);
			lines.push("");
			lines.push(...texts.map((t) => t.trimEnd()));
			lines.push("");
		}
		continue;
	}

	if (role !== "assistant") continue;

	const texts = parts.filter((p) => p.type === "text").map((p) => redact(p.text ?? ""));
	const reasonings = parts.filter((p) => p.type === "reasoning").map((p) => redact(p.text ?? ""));
	const tools = parts.filter((p) => p.type === "tool");

	if (stepNote) {
		lines.push(`> ${redact(stepNote)}`);
		lines.push("");
		stepNote = null;
	}

	if (reasonings.length) {
		lines.push(`<details>`);
		lines.push(`<summary>thinking</summary>`);
		lines.push("");
		for (const r of reasonings) lines.push(...r.trimEnd().split("\n"), "");
		lines.push(`</details>`);
		lines.push("");
	}

	for (const t of tools) {
		const tool = t.tool ?? "tool";
		let state = {};
		try {
			state = typeof t.state === "string" ? JSON.parse(t.state) : t.state ?? {};
		} catch {
			state = { raw: t.state };
		}
		const input = state.input ?? {};
		const output = state.output ?? "";
		const cmd = input.command ?? input.pattern ?? input.filePath ?? input.message ?? JSON.stringify(input);
		lines.push(`### \`${tool}\``);
		lines.push("");
		lines.push("```");
		lines.push(redact(String(cmd).trimEnd()));
		lines.push("```");
		lines.push("");
		if (output) {
			lines.push("<details>");
			lines.push("<summary>output</summary>");
			lines.push("");
			lines.push("```");
			lines.push(redact(String(output).trimEnd()));
			lines.push("```");
			lines.push("");
			lines.push("</details>");
			lines.push("");
		}
	}

	if (texts.length) {
		lines.push(`## ${info.model?.id ?? "Assistant"} (${time})`);
		lines.push("");
		lines.push(...texts.map((t) => t.trimEnd()));
		lines.push("");
	}
}

writeFileSync(outFile, lines.join("\n").replace(/\n{3,}/g, "\n\n") + "\n");
console.log(`wrote ${outFile} (${lines.length} lines)`);
