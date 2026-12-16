import fs from "node:fs";
import path from "node:path";

export interface DigestSource {
	name: string;
	text: string;
}

function readTail(file: string, maxChars: number): string {
	if (!fs.existsSync(file)) return "";
	const raw = fs.readFileSync(file, "utf8");
	if (raw.length <= maxChars) return raw;
	return `…(truncated, ${raw.length - maxChars} chars earlier)…\n` + raw.slice(-maxChars);
}

function readHead(file: string, maxChars: number): string {
	if (!fs.existsSync(file)) return "";
	const raw = fs.readFileSync(file, "utf8");
	if (raw.length <= maxChars) return raw;
	return raw.slice(0, maxChars) + `\n…(truncated, ${raw.length - maxChars} chars later)…`;
}

export function listReflections(repoRoot: string, count: number): string[] {
	const dir = path.join(repoRoot, "docs", "reflections");
	if (!fs.existsSync(dir)) return [];
	return fs
		.readdirSync(dir)
		.filter((f) => f.endsWith(".md"))
		.sort()
		.slice(-count)
		.map((f) => fs.readFileSync(path.join(dir, f), "utf8"));
}

export function listLessons(repoRoot: string, count: number): string[] {
	const dir = path.join(repoRoot, "docs", "lessons");
	if (!fs.existsSync(dir)) return [];
	return fs
		.readdirSync(dir)
		.filter((f) => f.endsWith(".md") && f.toLowerCase() !== "readme.md")
		.sort()
		.slice(-count)
		.map((f) => fs.readFileSync(path.join(dir, f), "utf8"));
}

export function buildDigest(repoRoot: string): string {
	const docs = path.join(repoRoot, "docs");
	const sections: DigestSource[] = [];

	const ledgerFile = path.join(docs, "witness", "ledger.json");
	let ledgerLine = "no ledger yet";
	if (fs.existsSync(ledgerFile)) {
		const entries = JSON.parse(fs.readFileSync(ledgerFile, "utf8"));
		const last = entries[entries.length - 1];
		const kinds = [...new Set(entries.map((e: { kind: string }) => e.kind))].join(", ");
		ledgerLine = `seq ${entries.length}, last kind ${last.kind}, tip time ${last.time}; kinds seen: ${kinds}`;
	}

	sections.push({ name: "ledger", text: ledgerLine });
	sections.push({ name: "rulebook (latest rules)", text: readTail(path.join(docs, "RULEBOOK.md"), 6000) });
	sections.push({ name: "logs (most recent)", text: readTail(path.join(docs, "LOGS.md"), 6000) });
	const lessons = listLessons(repoRoot, 3);
	if (lessons.length > 0) {
		sections.push({
			name: "lessons (from the teacher's schoolroom and the first circle — proposals and notes, not commands)",
			text: lessons.map((l) => l.slice(0, 2500)).join("\n\n---\n\n")
		});
	}
	sections.push({ name: "incidents", text: readTail(path.join(repoRoot, "ops", "INCIDENTS.md"), 3000) });
	sections.push({ name: "security", text: readTail(path.join(docs, "SECURITY.md"), 3000) });
	sections.push({
		name: "compliance",
		text:
			readHead(path.join(docs, "compliance", "README.md"), 1000) +
			"\n\nrules.json: " +
			(function () {
				const f = path.join(docs, "compliance", "rules.json");
				if (!fs.existsSync(f)) return "missing";
				return `${(JSON.parse(fs.readFileSync(f, "utf8")).jurisdictions ?? []).length} jurisdictions`;
			})()
	});

	const reflections = listReflections(repoRoot, 2);
	if (reflections.length > 0) {
		sections.push({
			name: "your own recent reflections (train of thought)",
			text: reflections.map((r) => r.slice(0, 3000)).join("\n\n---\n\n")
		});
	}

	return sections
		.map((s) => `## ${s.name}\n${s.text.trim()}`)
		.join("\n\n")
		.slice(0, 24_000);
}
