import type { CertaintyLevel } from "./charter.ts";

export const LEXICAL_PARTS_OF_SPEECH = ["noun", "verb", "adjective", "adverb", "pronoun", "other"] as const;
export type PartOfSpeech = (typeof LEXICAL_PARTS_OF_SPEECH)[number];

export const LEXICAL_RELATIONS = [
	"synonym",
	"near-synonym",
	"antonym",
	"is-a",
	"part-of",
	"used-for",
	"causes",
	"leads-to",
	"prevents",
	"enables",
	"feeling-situation",
	"feeling-need",
	"feeling-action",
	"example",
	"non-example"
] as const;
export type LexicalRelationType = (typeof LEXICAL_RELATIONS)[number];

export type LexicalRelation = {
	type: LexicalRelationType;
	targetSense?: string;
	targetWord?: string;
	note?: string;
};

export type WordSense = {
	id: string;
	word: string;
	sense: string;
	definition: string;
	partOfSpeech?: PartOfSpeech;
	conceptId?: string;
	status: CertaintyLevel;
	relations?: LexicalRelation[];
	examples?: string[];
	nonExamples?: string[];
	questions?: string[];
	source: string;
	approvedBy?: string;
	approvedAt?: string;
	licence?: string;
};

export type LexiconPackStatus = "draft" | "approved";

export type LexiconPack = {
	id: string;
	version: number;
	status: LexiconPackStatus;
	source?: "human";
	approvedBy?: string;
	approvedAt?: string;
	note?: string;
	senses: WordSense[];
};

export type LexiconValidationOptions = { allowDraft?: boolean };

const ID_RE = /^[a-z][a-z0-9-]{1,60}$/;
const WORD_RE = /^[a-zA-Z][a-zA-Z '-]{0,80}$/;

function nonEmpty(value: unknown): value is string {
	return typeof value === "string" && value.trim().length > 0;
}

export function validateWordSense(sense: WordSense, options: LexiconValidationOptions = {}): string[] {
	const errors: string[] = [];
	if (!sense || typeof sense !== "object") return ["word sense must be an object"];
	const where = sense?.id ? `sense ${sense.id}` : "sense";
	if (!nonEmpty(sense.id) || !ID_RE.test(sense.id)) errors.push(`${where}: invalid id`);
	if (!nonEmpty(sense.word) || !WORD_RE.test(sense.word.trim())) errors.push(`${where}: invalid word`);
	if (!nonEmpty(sense.sense)) errors.push(`${where}: sense label is required`);
	if (!nonEmpty(sense.definition)) errors.push(`${where}: definition is required`);
	if (!["defined", "proved", "taught", "observed", "unknown"].includes(sense.status)) errors.push(`${where}: invalid certainty status`);
	if (!nonEmpty(sense.source)) errors.push(`${where}: source is required`);
	if (sense.partOfSpeech && !LEXICAL_PARTS_OF_SPEECH.includes(sense.partOfSpeech)) errors.push(`${where}: invalid part of speech`);

	if (sense.status === "taught" && sense.source !== "human") errors.push(`${where}: taught senses must come from a human`);
	if (sense.status === "taught" && !nonEmpty(sense.approvedBy)) errors.push(`${where}: taught senses need human approval`);
	if (sense.status === "defined" && !["charter", "human", "dictionary", "definition"].includes(sense.source)) {
		errors.push(`${where}: defined senses come from the charter, a human, a dictionary or an agreed definition`);
	}
	if (!options.allowDraft && sense.status === "unknown") errors.push(`${where}: unknown senses cannot be active teaching`);
	if (!options.allowDraft && sense.status === "taught" && sense.licence && !nonEmpty(sense.licence)) {
		errors.push(`${where}: licence must be a non-empty string when provided`);
	}
	if (sense.relations) {
		for (const rel of sense.relations) {
			if (!LEXICAL_RELATIONS.includes(rel.type)) errors.push(`${where}: unknown relation ${String(rel.type)}`);
			if (!nonEmpty(rel.targetSense) && !nonEmpty(rel.targetWord)) errors.push(`${where}: relation needs targetSense or targetWord`);
			if (rel.note !== undefined && !nonEmpty(rel.note)) errors.push(`${where}: relation note cannot be empty`);
		}
	}
	if (sense.examples) for (const ex of sense.examples) if (!nonEmpty(ex)) errors.push(`${where}: empty example`);
	if (sense.nonExamples) for (const ex of sense.nonExamples) if (!nonEmpty(ex)) errors.push(`${where}: empty non-example`);
	if (sense.questions) for (const q of sense.questions) if (!nonEmpty(q)) errors.push(`${where}: empty question`);
	return errors;
}

export function validateLexiconPack(pack: LexiconPack, options: LexiconValidationOptions = {}): string[] {
	const errors: string[] = [];
	if (!pack || typeof pack !== "object") return ["lexicon pack must be an object"];
	if (!nonEmpty(pack.id) || !ID_RE.test(pack.id)) errors.push("lexicon pack: invalid id");
	if (!Number.isInteger(pack.version) || pack.version < 1) errors.push("lexicon pack: version must be a positive integer");
	if (!["draft", "approved"].includes(pack.status)) errors.push("lexicon pack: status must be draft or approved");
	if (pack.status !== "approved" && !options.allowDraft) errors.push("lexicon pack: draft packs cannot be active teaching");
	if (pack.status === "approved") {
		if (pack.source !== "human") errors.push("lexicon pack: approved packs must be human-approved");
		if (!nonEmpty(pack.approvedBy)) errors.push("lexicon pack: approvedBy is required");
		if (!nonEmpty(pack.approvedAt)) errors.push("lexicon pack: approvedAt is required");
	}
	if (!Array.isArray(pack.senses) || pack.senses.length === 0) {
		errors.push("lexicon pack: at least one word sense is required");
		return errors;
	}
	const ids = new Set<string>();
	const wordSenses = new Set<string>();
	for (const sense of pack.senses) {
		errors.push(...validateWordSense(sense, options));
		if (sense?.id) {
			if (ids.has(sense.id)) errors.push(`duplicate sense id: ${sense.id}`);
			ids.add(sense.id);
		}
		if (sense?.word && sense?.sense) {
			const key = `${sense.word.trim().toLowerCase()}::${sense.sense.trim().toLowerCase()}`;
			if (wordSenses.has(key)) errors.push(`duplicate word sense: ${sense.word} / ${sense.sense}`);
			wordSenses.add(key);
		}
	}
	for (const sense of pack.senses) {
		for (const rel of sense.relations ?? []) {
			if (rel.targetSense && !ids.has(rel.targetSense)) {
				errors.push(`sense ${sense.id}: relation targetSense not found: ${rel.targetSense}`);
			}
		}
	}
	return errors;
}

export function isActiveLexiconPack(pack: LexiconPack): boolean {
	return pack?.status === "approved" && validateLexiconPack(pack).length === 0;
}

export function findWordSenses(pack: LexiconPack, word: string): WordSense[] {
	const needle = word.trim().toLowerCase();
	if (!needle) return [];
	return pack.senses.filter((s) => s.word.trim().toLowerCase() === needle);
}

export type LexiconSenseExplanation = {
	id: string;
	word: string;
	sense: string;
	definition: string;
	partOfSpeech: PartOfSpeech | null;
	conceptId: string | null;
	certainty: CertaintyLevel;
	synonyms: string[];
	nearSynonyms: string[];
	antonyms: string[];
	causes: string[];
	leadsTo: string[];
	feelingSituations: string[];
	feelingNeeds: string[];
	feelingActions: string[];
	examples: string[];
	nonExamples: string[];
	questions: string[];
};

function targetLabels(sense: WordSense, type: LexicalRelationType): string[] {
	return (sense.relations ?? [])
		.filter((r) => r.type === type)
		.map((r) => (r.targetSense ? r.targetSense : r.targetWord ?? ""))
		.filter((v) => v.length > 0);
}

export function explainWordSense(sense: WordSense): LexiconSenseExplanation {
	return {
		id: sense.id,
		word: sense.word,
		sense: sense.sense,
		definition: sense.definition,
		partOfSpeech: sense.partOfSpeech ?? null,
		conceptId: sense.conceptId ?? null,
		certainty: sense.status,
		synonyms: targetLabels(sense, "synonym"),
		nearSynonyms: targetLabels(sense, "near-synonym"),
		antonyms: targetLabels(sense, "antonym"),
		causes: targetLabels(sense, "causes"),
		leadsTo: targetLabels(sense, "leads-to"),
		feelingSituations: targetLabels(sense, "feeling-situation"),
		feelingNeeds: targetLabels(sense, "feeling-need"),
		feelingActions: targetLabels(sense, "feeling-action"),
		examples: sense.examples ?? [],
		nonExamples: sense.nonExamples ?? [],
		questions: sense.questions ?? []
	};
}

export type LexiconAnswer =
	| { status: "known"; word: string; sense: LexiconSenseExplanation }
	| { status: "needs-sense"; word: string; senses: { id: string; sense: string; definition: string }[]; question: string }
	| { status: "unknown"; word: string; question: string };

export function answerLexiconLookup(packs: LexiconPack[], word: string, senseLabel?: string): LexiconAnswer {
	const cleanWord = typeof word === "string" ? word.trim() : "";
	if (!cleanWord) return { status: "unknown", word: "", question: "Which word should I learn a sense for?" };
	const matches: WordSense[] = [];
	for (const pack of packs ?? []) {
		if (!isActiveLexiconPack(pack)) continue;
		matches.push(...findWordSenses(pack, cleanWord));
	}
	if (matches.length === 0) {
		return {
			status: "unknown",
			word: cleanWord,
			question: `I do not have a human-approved sense for "${cleanWord}" yet. What does it mean in this context?`
		};
	}
	if (senseLabel) {
		const exact = matches.find((m) => m.sense.trim().toLowerCase() === senseLabel.trim().toLowerCase() || m.id.toLowerCase() === senseLabel.trim().toLowerCase());
		if (exact) return { status: "known", word: cleanWord, sense: explainWordSense(exact) };
		return { status: "unknown", word: cleanWord, question: `I know the word "${cleanWord}", but not the sense "${senseLabel}". Which sense did you mean?` };
	}
	if (matches.length === 1) return { status: "known", word: cleanWord, sense: explainWordSense(matches[0]) };
	return {
		status: "needs-sense",
		word: cleanWord,
		senses: matches.map((m) => ({ id: m.id, sense: m.sense, definition: m.definition })),
		question: `The word "${cleanWord}" has more than one taught sense. Which one do you mean?`
	};
}
