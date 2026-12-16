import fs from "node:fs";
import path from "node:path";
import { buildDigest } from "./digest.ts";
import { appendEntry, hashEntry } from "@artirfs/ledger";
import { judgeProblem } from "@artirfs/core";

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

function deterministicReflection(digest: string): Reflection {
	const decision = judgeProblem({
		text: "reflect on the public digest",
		goal: "read the public digest and decide whether any proposal is worth making",
		ownGoal: "check the public digest for unanswered questions or contradictions and propose at most one useful next step",
		autonomyAllowed: true,
		benefit: "low"
	});
	const mentionsWeights = /qwen3 14b|pretrained weights|ollama/i.test(digest);
	return {
		summary: [
			"Math-only artirfs core reflection: no pretrained weights, no datasets, no solving reward.",
			decision.message,
			mentionsWeights
				? "The digest still mentions a pretrained model; flag it as an archived/historical reference and keep active knowledge weightless."
				: "The digest contains no active pretrained-model dependency."
		].join(" "),
		keep: [
			"People teach; the core never trains on AI data or hidden weights.",
			"Solving is only one action; asking, teaching, looking up, refusing, doing nothing and resting are equally real.",
			"Level 0 changes need human approval and public logging."
		],
		change: [
			{
				topic: "schoolroom",
				proposal: "test judgement quality on solve / ask / teach / refuse / do-nothing cases instead of answer count.",
				reason: "measure whether the core chooses the right action, not whether it compulsively solves."
			}
		],
		contradictions: mentionsWeights
			? ["The digest still mentions a pretrained model while the active mind is weightless; clean remaining active references."]
			: [],
		questions: ["Which problem is worth solving, and should the core solve it, teach it, ask, look it up, refuse, or do nothing?"]
	};
}

export async function reflect(repoRoot: string, keyPath: string): Promise<{ seq: number; tip: string; markdown: string }> {
	const digest = buildDigest(repoRoot);
	const reflection = deterministicReflection(digest);

	const now = new Date();
	const dateStr = now.toISOString().slice(0, 10);
	const key = fs.readFileSync(keyPath, "utf8").trim();

	const ledgerFile = path.join(repoRoot, "docs", "witness", "ledger.json");
	const entries = fs.existsSync(ledgerFile) ? JSON.parse(fs.readFileSync(ledgerFile, "utf8")) : [];
	const entry = await appendEntry(entries, {
		kind: "reflect",
		payload: {
			date: dateStr,
			core: "math-judgement-v0.1",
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
		"*signed into the witness ledger, kind `reflect` — math-only core, no pretrained weights*",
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
