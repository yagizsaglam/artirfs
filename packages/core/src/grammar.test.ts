import { describe, it, expect } from "vitest";
import { compareGrammarPatterns, explainGrammarPattern, findGrammarPatterns, isActiveGrammarPack, lookupGrammarPattern, validateGrammarPack, type GrammarPack } from "./grammar.ts";

const english: GrammarPack = {
	id: "grammar-en",
	version: 1,
	language: { name: "English", code: "en", scripts: ["Latin"] },
	status: "approved",
	source: "human",
	approvedBy: "Yagiz",
	approvedAt: "2026-12-17T00:00:00Z",
	features: [{ id: "tense", name: "tense", description: "verb time marking" }],
	patterns: [
		{
			id: "svo-statement",
			name: "subject-verb-object statement",
			kind: "statement",
			wordOrder: "SVO",
			roles: ["agent", "action", "patient"],
			features: ["tense"],
			examples: [{ text: "The human pressed the button.", meaningFrame: { agent: "human", action: "pressed", patient: "button" } }],
			certainty: "taught"
		},
		{
			id: "yes-no-question",
			name: "yes/no question",
			kind: "question",
			wordOrder: "aux-subject-verb-object",
			roles: ["speaker", "listener", "question"],
			examples: [{ text: "Can you press the button?" }],
			certainty: "taught"
		}
	]
};

const turkish: GrammarPack = {
	id: "grammar-tr",
	version: 1,
	language: { name: "Turkish", code: "tr", scripts: ["Latin"] },
	status: "approved",
	source: "human",
	approvedBy: "Yagiz",
	approvedAt: "2026-12-17T00:00:00Z",
	features: [{ id: "evidentiality", name: "evidentiality", description: "source of knowledge marking" }],
	patterns: [
		{
			id: "sov-statement",
			name: "subject-object-verb statement",
			kind: "statement",
			wordOrder: "SOV",
			roles: ["agent", "patient", "action"],
			features: ["evidentiality"],
			examples: [{ text: "İnsan düğmeye bastı.", translation: "The human pressed the button." }],
			certainty: "taught"
		}
	]
};

describe("grammar packs — language-neutral schema with human approval", () => {
	it("validates approved packs, rejects drafts, and exposes patterns", () => {
		expect(validateGrammarPack(english)).toEqual([]);
		expect(validateGrammarPack(turkish)).toEqual([]);
		expect(isActiveGrammarPack(english)).toBe(true);
		const draft: GrammarPack = { ...english, status: "draft", source: undefined, approvedBy: undefined, approvedAt: undefined };
		expect(validateGrammarPack(draft).length).toBeGreaterThan(0);
		expect(validateGrammarPack(draft, { allowDraft: true })).toEqual([]);
		expect(isActiveGrammarPack(draft)).toBe(false);
		expect(lookupGrammarPattern([draft], "svo-statement").status).toBe("unknown");
		expect(findGrammarPatterns(english, "question")).toHaveLength(1);
	});

	it("explains a pattern and asks unknown when not taught", () => {
		const found = lookupGrammarPattern([english, turkish], "sov-statement");
		expect(found.status).toBe("known");
		if (found.status === "known") {
			expect(found.pattern.language.name).toBe("Turkish");
			expect(found.pattern.wordOrder).toBe("SOV");
			expect(found.pattern.roles).toContain("agent");
		}
		const missing = lookupGrammarPattern([english, turkish], "passive-statement");
		expect(missing.status).toBe("unknown");
		if (missing.status === "unknown") expect(missing.question).toContain("passive-statement");
	});

	it("compares patterns cross-linguistically without forcing one grammar", () => {
		const comparison = compareGrammarPatterns(english, "svo-statement", turkish, "sov-statement");
		expect(comparison).not.toBeNull();
		expect(comparison!.sharedRoles).toContain("agent");
		expect(comparison!.differences.join(" ")).toContain("word order");
		expect(comparison!.differences.join(" ")).toContain("evidentiality");
		expect(comparison!.note).toContain("does not claim all languages");
	});

	it("rejects malformed patterns and duplicate ids", () => {
		const bad: GrammarPack = {
			...english,
			patterns: [
				{ ...english.patterns[0], roles: ["not-a-role" as never] },
				{ ...english.patterns[1], id: "svo-statement" }
			]
		};
		const errors = validateGrammarPack(bad).join(" ");
		expect(errors).toContain("unknown role");
		expect(errors).toContain("duplicate pattern id");
	});
});
