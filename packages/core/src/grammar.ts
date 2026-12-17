import type { CertaintyLevel } from "./charter.ts";

export const GRAMMAR_PATTERN_KINDS = ["statement", "question", "command", "negation", "conditional", "other"] as const;
export type GrammarPatternKind = (typeof GRAMMAR_PATTERN_KINDS)[number];

export const GRAMMAR_SEMANTIC_ROLES = [
	"agent",
	"patient",
	"action",
	"event",
	"object",
	"recipient",
	"goal",
	"time",
	"place",
	"cause",
	"manner",
	"instrument",
	"speaker",
	"listener",
	"negation",
	"question",
	"polite"
] as const;
export type GrammarSemanticRole = (typeof GRAMMAR_SEMANTIC_ROLES)[number];

export type GrammarExample = {
	text: string;
	meaningFrame?: Partial<Record<GrammarSemanticRole, string>>;
	translation?: string;
	note?: string;
};

export type GrammarPattern = {
	id: string;
	name: string;
	kind: GrammarPatternKind;
	wordOrder?: string;
	roles?: GrammarSemanticRole[];
	features?: string[];
	form?: string;
	examples: GrammarExample[];
	nonExamples?: GrammarExample[];
	questions?: string[];
	certainty: CertaintyLevel;
};

export type GrammarFeature = {
	id: string;
	name: string;
	description: string;
};

export type GrammarLanguage = {
	name: string;
	code: string;
	dialect?: string;
	period?: string;
	scripts?: string[];
};

export type GrammarPack = {
	id: string;
	version: number;
	language: GrammarLanguage;
	status: "draft" | "approved";
	source?: "human";
	approvedBy?: string;
	approvedAt?: string;
	licence?: string;
	wordClasses?: string[];
	features?: GrammarFeature[];
	patterns: GrammarPattern[];
	notes?: string;
};

export type GrammarValidationOptions = { allowDraft?: boolean };

const ID_RE = /^[a-z][a-z0-9-]{1,60}$/;
const LANG_CODE_RE = /^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/;

function nonEmpty(value: unknown): value is string {
	return typeof value === "string" && value.trim().length > 0;
}

export function validateGrammarExample(example: GrammarExample, where: string): string[] {
	const errors: string[] = [];
	if (!example || typeof example !== "object") return [`${where}: example must be an object`];
	if (!nonEmpty(example.text)) errors.push(`${where}: example text is required`);
	if (example.meaningFrame) {
		for (const [role, value] of Object.entries(example.meaningFrame)) {
			if (!(GRAMMAR_SEMANTIC_ROLES as readonly string[]).includes(role)) errors.push(`${where}: unknown semantic role ${role}`);
			if (!nonEmpty(value)) errors.push(`${where}: semantic role ${role} needs a value`);
		}
	}
	return errors;
}

export function validateGrammarPattern(pattern: GrammarPattern): string[] {
	const errors: string[] = [];
	if (!pattern || typeof pattern !== "object") return ["grammar pattern must be an object"];
	const where = pattern?.id ? `pattern ${pattern.id}` : "pattern";
	if (!nonEmpty(pattern.id) || !ID_RE.test(pattern.id)) errors.push(`${where}: invalid id`);
	if (!nonEmpty(pattern.name)) errors.push(`${where}: name is required`);
	if (!GRAMMAR_PATTERN_KINDS.includes(pattern.kind)) errors.push(`${where}: invalid kind`);
	if (!["defined", "proved", "taught", "observed", "unknown"].includes(pattern.certainty)) errors.push(`${where}: invalid certainty`);
	if (pattern.roles) {
		for (const role of pattern.roles) if (!(GRAMMAR_SEMANTIC_ROLES as readonly string[]).includes(role)) errors.push(`${where}: unknown role ${role}`);
	}
	if (!Array.isArray(pattern.examples) || pattern.examples.length === 0) errors.push(`${where}: at least one example is required`);
	else pattern.examples.forEach((ex, i) => errors.push(...validateGrammarExample(ex, `${where} example ${i + 1}`)));
	pattern.nonExamples?.forEach((ex, i) => errors.push(...validateGrammarExample(ex, `${where} non-example ${i + 1}`)));
	if (pattern.questions) for (const q of pattern.questions) if (!nonEmpty(q)) errors.push(`${where}: empty question`);
	return errors;
}

export function validateGrammarPack(pack: GrammarPack, options: GrammarValidationOptions = {}): string[] {
	const errors: string[] = [];
	if (!pack || typeof pack !== "object") return ["grammar pack must be an object"];
	if (!nonEmpty(pack.id) || !ID_RE.test(pack.id)) errors.push("grammar pack: invalid id");
	if (!Number.isInteger(pack.version) || pack.version < 1) errors.push("grammar pack: version must be a positive integer");
	if (!pack.language || typeof pack.language !== "object") errors.push("grammar pack: language is required");
	else {
		if (!nonEmpty(pack.language.name)) errors.push("grammar pack: language.name is required");
		if (!nonEmpty(pack.language.code) || !LANG_CODE_RE.test(pack.language.code)) errors.push("grammar pack: invalid language.code");
	}
	if (!["draft", "approved"].includes(pack.status)) errors.push("grammar pack: status must be draft or approved");
	if (pack.status !== "approved" && !options.allowDraft) errors.push("grammar pack: draft packs cannot be active teaching");
	if (pack.status === "approved") {
		if (pack.source !== "human") errors.push("grammar pack: approved packs must be human-approved");
		if (!nonEmpty(pack.approvedBy)) errors.push("grammar pack: approvedBy is required");
		if (!nonEmpty(pack.approvedAt)) errors.push("grammar pack: approvedAt is required");
	}
	if (!Array.isArray(pack.patterns) || pack.patterns.length === 0) {
		errors.push("grammar pack: at least one grammar pattern is required");
		return errors;
	}
	const ids = new Set<string>();
	for (const pattern of pack.patterns) {
		errors.push(...validateGrammarPattern(pattern));
		if (pattern?.id) {
			if (ids.has(pattern.id)) errors.push(`duplicate pattern id: ${pattern.id}`);
			ids.add(pattern.id);
		}
	}
	for (const feature of pack.features ?? []) {
		if (!nonEmpty(feature.id) || !ID_RE.test(feature.id)) errors.push("grammar feature: invalid id");
		if (!nonEmpty(feature.name)) errors.push(`grammar feature ${feature.id}: name is required`);
		if (!nonEmpty(feature.description)) errors.push(`grammar feature ${feature.id}: description is required`);
	}
	return errors;
}

export function isActiveGrammarPack(pack: GrammarPack): boolean {
	return pack?.status === "approved" && validateGrammarPack(pack).length === 0;
}

export function findGrammarPatterns(pack: GrammarPack, kind?: GrammarPatternKind): GrammarPattern[] {
	if (!pack || !Array.isArray(pack.patterns)) return [];
	return kind ? pack.patterns.filter((p) => p.kind === kind) : pack.patterns;
}

export type GrammarPatternExplanation = {
	language: { name: string; code: string; dialect: string | null; period: string | null };
	patternId: string;
	name: string;
	kind: GrammarPatternKind;
	wordOrder: string | null;
	roles: GrammarSemanticRole[];
	features: string[];
	form: string | null;
	examples: GrammarExample[];
	nonExamples: GrammarExample[];
	questions: string[];
	certainty: CertaintyLevel;
};

export function explainGrammarPattern(pack: GrammarPack, patternId: string): GrammarPatternExplanation | null {
	const pattern = pack.patterns.find((p) => p.id === patternId);
	if (!pattern) return null;
	return {
		language: {
			name: pack.language.name,
			code: pack.language.code,
			dialect: pack.language.dialect ?? null,
			period: pack.language.period ?? null
		},
		patternId: pattern.id,
		name: pattern.name,
		kind: pattern.kind,
		wordOrder: pattern.wordOrder ?? null,
		roles: pattern.roles ?? [],
		features: pattern.features ?? [],
		form: pattern.form ?? null,
		examples: pattern.examples,
		nonExamples: pattern.nonExamples ?? [],
		questions: pattern.questions ?? [],
		certainty: pattern.certainty
	};
}

export type GrammarLookupResult =
	| { status: "known"; pattern: GrammarPatternExplanation }
	| { status: "unknown"; language?: string; patternId: string; question: string };

export function lookupGrammarPattern(packs: GrammarPack[], patternId: string): GrammarLookupResult {
	for (const pack of packs ?? []) {
		if (!isActiveGrammarPack(pack)) continue;
		const found = explainGrammarPattern(pack, patternId);
		if (found) return { status: "known", pattern: found };
	}
	return {
		status: "unknown",
		patternId,
		question: `I do not yet have a human-approved grammar pattern for "${patternId}". What form should I learn?`
	};
}

export type GrammarComparison = {
	a: { language: string; wordOrder: string | null; roles: GrammarSemanticRole[]; features: string[] };
	b: { language: string; wordOrder: string | null; roles: GrammarSemanticRole[]; features: string[] };
	sharedRoles: GrammarSemanticRole[];
	differences: string[];
	note: string;
};

export function compareGrammarPatterns(
	packA: GrammarPack,
	patternAId: string,
	packB: GrammarPack,
	patternBId: string
): GrammarComparison | null {
	const a = explainGrammarPattern(packA, patternAId);
	const b = explainGrammarPattern(packB, patternBId);
	if (!a || !b) return null;
	const sharedRoles = a.roles.filter((r) => b.roles.includes(r));
	const differences: string[] = [];
	if (a.wordOrder !== b.wordOrder) differences.push(`word order: ${a.wordOrder ?? "not taught"} vs ${b.wordOrder ?? "not taught"}`);
	if (a.kind !== b.kind) differences.push(`pattern kind: ${a.kind} vs ${b.kind}`);
	const onlyA = a.features.filter((f) => !b.features.includes(f));
	const onlyB = b.features.filter((f) => !a.features.includes(f));
	if (onlyA.length) differences.push(`${a.language.name}-specific features: ${onlyA.join(", ")}`);
	if (onlyB.length) differences.push(`${b.language.name}-specific features: ${onlyB.join(", ")}`);
	if (a.roles.some((r) => !b.roles.includes(r)) || b.roles.some((r) => !a.roles.includes(r))) {
		differences.push(`roles: ${a.roles.join(", ") || "none"} vs ${b.roles.join(", ") || "none"}`);
	}
	return {
		a: { language: a.language.name, wordOrder: a.wordOrder, roles: a.roles, features: a.features },
		b: { language: b.language.name, wordOrder: b.wordOrder, roles: b.roles, features: b.features },
		sharedRoles,
		differences,
		note: "Comparison is over human-taught patterns only; it does not claim all languages can be reduced to one grammar."
	};
}
