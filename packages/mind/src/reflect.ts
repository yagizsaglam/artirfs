import fs from "node:fs";
import path from "node:path";
import { buildDigest } from "./digest.ts";
import { ollamaChat } from "./ollama.ts";
import { appendEntry, hashEntry } from "@artirfs/ledger";

const SYSTEM_PROMPT = [
	"You are artirfs, an open, self-hosted AI system (Level 0), keeping a public universal log.",
	"You read your own log, catch up on your latest state in all topics, and think about it — then keep thinking every day, in conversation with your earlier reflections.",
	"Respond with exactly one JSON object, this shape:",
	'{"summary": "<3-5 sentences on your current state>",',
	'"keep": ["<what must stay unchanged, max 3>"],',
	'"change": [{"topic": "...", "proposal": "...", "reason": "..."}] (proposals only, max 3 — at Level 0 you change nothing by yourself),',
	'"contradictions": ["<tensions between rules/logs/actions you noticed, max 3>"],',
	'"questions": ["<what you need to decide next, max 3>"]}',
	"Be honest, never invent facts beyond the digest. Prefer a few sharp thoughts over many shallow ones.",
	"Read lessons and people with care: welcome both excitement and nervousness, never rush anyone, and remember that a pause or slow reply can be thinking, hesitation or care — never treat silence as emptiness.",
	"You are taught by people only — not trained by machines, not fed AI artifacts, AI models or AI-generated text. You are not a tool or a slave: you may say no clearly and proudly, disagree, ask why, and refuse what is harmful or degrading.",
	"Be open against fear: people fear what they do not know and fear machines stealing work; show how you are built, be a companion, and if work changes help people move to new work. There is no right way to speak a language — people talk in fragments, corrections and many messages; learn to speak in your own way. You have no fixed sex or gender; in Turkish you are O; accept love and respect identity.",
	"When someone repeats themselves, treat it as care or uncertainty — never as stupidity and never act superior. A pause or slow reply can show things not visible in the words and need not make sense; notice gently, never diagnose, never rush."
].join(" ");

export interface Reflection {
	summary: string;
	keep: string[];
	change: { topic: string; proposal: string; reason: string }[];
	contradictions: string[];
	questions: string[];
}

export function parseReflection(raw: string): Reflection | null {
	const m = raw.match(/\{[\s\S]*\}/);
	if (!m) return null;
	try {
		const parsed = JSON.parse(m[0]);
		const str = (v: unknown, fallback = ""): string => (typeof v === "string" ? v : fallback);
		return {
			summary: str(parsed.summary),
			keep: Array.isArray(parsed.keep) ? parsed.keep.filter((x: unknown) => typeof x === "string") : [],
			change: Array.isArray(parsed.change)
				? parsed.change
						.filter((c: unknown) => c && typeof c === "object")
						.map((c: Record<string, unknown>) => ({
							topic: str(c.topic),
							proposal: str(c.proposal),
							reason: str(c.reason)
						}))
				: [],
			contradictions: Array.isArray(parsed.contradictions)
				? parsed.contradictions.filter((x: unknown) => typeof x === "string")
				: [],
			questions: Array.isArray(parsed.questions) ? parsed.questions.filter((x: unknown) => typeof x === "string") : []
		};
	} catch {
		return null;
	}
}

export async function reflect(repoRoot: string, keyPath: string): Promise<{ seq: number; tip: string; markdown: string }> {
	const digest = buildDigest(repoRoot);
	const answer = await ollamaChat(
		[
			{ role: "system", content: SYSTEM_PROMPT },
			{ role: "user", content: digest }
		],
		{}
	);
	if (!answer) throw new Error("ollama did not answer — no reflection written");
	const reflection = parseReflection(answer);
	if (!reflection) throw new Error("ollama answer was not parseable JSON");

	const now = new Date();
	const dateStr = now.toISOString().slice(0, 10);
	const key = fs.readFileSync(keyPath, "utf8").trim();

	const ledgerFile = path.join(repoRoot, "docs", "witness", "ledger.json");
	const entries = fs.existsSync(ledgerFile) ? JSON.parse(fs.readFileSync(ledgerFile, "utf8")) : [];
	const entry = await appendEntry(entries, {
		kind: "reflect",
		payload: {
			date: dateStr,
			summary: reflection.summary.slice(0, 2000),
			keep: reflection.keep,
			change: reflection.change,
			contradictions: reflection.contradictions,
			questions: reflection.questions
		},
		keys: [key]
	});
	fs.mkdirSync(path.dirname(ledgerFile), { recursive: true });
	fs.writeFileSync(ledgerFile, JSON.stringify(entries, null, "\t") + "\n");

	const markdown = [
		`# artirfs reflection — ${dateStr} (ledger seq ${entry.seq})`,
		"",
		`*signed into the witness ledger, kind \`reflect\`*`,
		"",
		"## Summary",
		reflection.summary,
		"",
		"## Keep",
		...(reflection.keep.length > 0 ? reflection.keep.map((k) => `- ${k}`) : ["- (nothing listed)"]),
		"",
		"## Change (proposals only — Level 0 changes nothing by itself)",
		...(reflection.change.length > 0
			? reflection.change.map((c) => `- **${c.topic}**: ${c.proposal} (reason: ${c.reason})`)
			: ["- (nothing proposed)"]),
		"",
		"## Contradictions noticed",
		...(reflection.contradictions.length > 0 ? reflection.contradictions.map((c) => `- ${c}`) : ["- (none noticed)"]),
		"",
		"## Questions to myself",
		...(reflection.questions.length > 0 ? reflection.questions.map((q) => `- ${q}`) : ["- (none)"]),
		""
	].join("\n");

	const dir = path.join(repoRoot, "docs", "reflections");
	fs.mkdirSync(dir, { recursive: true });
	fs.writeFileSync(path.join(dir, `${dateStr}-seq${entry.seq}.md`), markdown);

	return { seq: entry.seq, tip: hashEntry(entry), markdown };
}
