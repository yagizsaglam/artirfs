import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
	answerLexiconLookup,
	explainWordSense,
	findWordSenses,
	isActiveLexiconPack,
	validateLexiconPack,
	validateWordSense,
	type LexiconPack
} from "./lexicon.ts";

const approvedLexicon: LexiconPack = {
	id: "test-lexicon",
	version: 1,
	status: "approved",
	source: "human",
	approvedBy: "Yagiz",
	approvedAt: "2026-12-17T00:00:00Z",
	senses: [
		{
			id: "button-ui",
			word: "button",
			sense: "interface control",
			partOfSpeech: "noun",
			conceptId: "button",
			status: "defined",
			definition: "An interface control representing one specific human-triggerable action.",
			relations: [
				{ type: "near-synonym", targetWord: "control", note: "near, not exact" },
				{ type: "causes", targetWord: "event" }
			],
			examples: ["A sign-in button."],
			nonExamples: ["A paragraph."],
			questions: ["What happens on press?"],
			source: "human"
		},
		{
			id: "button-fastener",
			word: "button",
			sense: "clothing fastener",
			partOfSpeech: "noun",
			status: "defined",
			definition: "A small disc or knob used to fasten clothing.",
			source: "human"
		},
		{
			id: "nervous-person",
			word: "nervous",
			sense: "anxious about what may happen",
			partOfSpeech: "adjective",
			status: "taught",
			definition: "A human feeling-state of worry or unease about an uncertain situation.",
			relations: [
				{ type: "feeling-situation", targetWord: "uncertainty" },
				{ type: "feeling-need", targetWord: "safety" },
				{ type: "feeling-action", targetWord: "gentleness" }
			],
			source: "human",
			approvedBy: "Yagiz"
		}
	]
};

describe("lexicon: human-approved word senses and relations", () => {
	it("validates an active approved lexicon and explains senses with relations", () => {
		expect(validateLexiconPack(approvedLexicon)).toEqual([]);
		expect(isActiveLexiconPack(approvedLexicon)).toBe(true);
		const senses = findWordSenses(approvedLexicon, "button");
		expect(senses).toHaveLength(2);
		const explanation = explainWordSense(senses[0]);
		expect(explanation.nearSynonyms).toEqual(["control"]);
		expect(explanation.causes).toEqual(["event"]);
		expect(explanation.examples).toEqual(["A sign-in button."]);
	});

	it("asks which sense when a word has more than one taught sense", () => {
		const ambiguous = answerLexiconLookup([approvedLexicon], "button");
		expect(ambiguous.status).toBe("needs-sense");
		if (ambiguous.status === "needs-sense") {
			expect(ambiguous.senses).toHaveLength(2);
			expect(ambiguous.question).toContain("more than one taught sense");
		}
		const exact = answerLexiconLookup([approvedLexicon], "button", "interface control");
		expect(exact.status).toBe("known");
		if (exact.status === "known") expect(exact.sense.id).toBe("button-ui");
		const byId = answerLexiconLookup([approvedLexicon], "button", "button-fastener");
		expect(byId.status).toBe("known");
		if (byId.status === "known") expect(byId.sense.sense).toBe("clothing fastener");
	});

	it("returns unknown + question for missing words or unknown senses", () => {
		const missing = answerLexiconLookup([approvedLexicon], "quantum");
		expect(missing.status).toBe("unknown");
		if (missing.status === "unknown") expect(missing.question).toContain("quantum");
		const badSense = answerLexiconLookup([approvedLexicon], "button", "airplane");
		expect(badSense.status).toBe("unknown");
	});

	it("exposes human feeling-language links (situation, need, action)", () => {
		const result = answerLexiconLookup([approvedLexicon], "nervous");
		expect(result.status).toBe("known");
		if (result.status === "known") {
			expect(result.sense.feelingSituations).toEqual(["uncertainty"]);
			expect(result.sense.feelingNeeds).toEqual(["safety"]);
			expect(result.sense.feelingActions).toEqual(["gentleness"]);
			expect(result.sense.certainty).toBe("taught");
		}
	});

	it("rejects drafts as active teaching and requires human approval for taught senses", () => {
		const draft: LexiconPack = { ...approvedLexicon, status: "draft", source: undefined, approvedBy: undefined, approvedAt: undefined };
		expect(validateLexiconPack(draft).length).toBeGreaterThan(0);
		expect(validateLexiconPack(draft, { allowDraft: true })).toEqual([]);
		expect(isActiveLexiconPack(draft)).toBe(false);
		expect(answerLexiconLookup([draft], "button").status).toBe("unknown");
		const bad = validateWordSense({ ...approvedLexicon.senses[2], source: "machine" });
		expect(bad.join(" ")).toContain("human");
	});

	it("catches broken relation targets and duplicate senses", () => {
		const broken: LexiconPack = {
			...approvedLexicon,
			senses: [
				{ ...approvedLexicon.senses[0], relations: [{ type: "causes", targetSense: "missing-sense" }] },
				{ ...approvedLexicon.senses[1] }
			]
		};
		expect(validateLexiconPack(broken).join(" ")).toContain("targetSense not found");
		const duplicate: LexiconPack = {
			...approvedLexicon,
			senses: [approvedLexicon.senses[0], { ...approvedLexicon.senses[0], id: "button-ui-2" }]
		};
		expect(validateLexiconPack(duplicate).join(" ")).toContain("duplicate word sense");
	});

	it("validates the draft lexicon file without activating it", () => {
		const file = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../../../docs/teaching/lexicon/lexicon.draft.json");
		const data = JSON.parse(fs.readFileSync(file, "utf8")) as LexiconPack;
		expect(data.status).toBe("draft");
		expect(validateLexiconPack(data, { allowDraft: true })).toEqual([]);
		expect(isActiveLexiconPack(data)).toBe(false);
		expect(findWordSenses(data, "button")).toHaveLength(2);
	});
});
