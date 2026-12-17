import type { CertaintyLevel } from "./charter.ts";

export const ONTOLOGY_PRIMITIVES = [
	"entity",
	"part",
	"property",
	"state",
	"change",
	"event",
	"action",
	"agent",
	"goal",
	"permission",
	"tool",
	"input",
	"output",
	"interface",
	"symbol",
	"meaning",
	"cause",
	"effect",
	"alternative",
	"tradeoff",
	"failure",
	"unknown"
] as const;

export type OntologyPrimitive = (typeof ONTOLOGY_PRIMITIVES)[number];

export const WORLD_RELATIONS = [
	"is-a",
	"part-of",
	"has-part",
	"used-for",
	"causes",
	"leads-to",
	"prevents",
	"enables",
	"precondition",
	"effect",
	"alternative",
	"synonym",
	"near-synonym",
	"antonym",
	"example",
	"non-example"
] as const;

export type WorldRelationType = (typeof WORLD_RELATIONS)[number];

export type WorldRelation = {
	type: WorldRelationType;
	target: string;
	note?: string;
};

export type WorldConcept = {
	id: string;
	term: string;
	status: CertaintyLevel;
	definition: string;
	why?: string;
	how?: string;
	without?: string;
	parts?: string[];
	relations?: WorldRelation[];
	examples?: string[];
	nonExamples?: string[];
	failureModes?: string[];
	questions?: string[];
	source: string;
	approvedBy?: string;
	approvedAt?: string;
	licence?: string;
};

export type WorldPackStatus = "draft" | "approved";

export type WorldPack = {
	id: string;
	version: number;
	status: WorldPackStatus;
	approvedBy?: string;
	approvedAt?: string;
	source?: "human";
	note?: string;
	concepts: WorldConcept[];
};

export type WorldValidationOptions = { allowDraft?: boolean };

const ID_RE = /^[a-z][a-z0-9-]{1,60}$/;
const TERM_RE = /^[a-zA-Z][a-zA-Z0-9 _-]{0,80}$/;

function nonEmpty(value: unknown): value is string {
	return typeof value === "string" && value.trim().length > 0;
}

export function validateWorldConcept(concept: WorldConcept, options: WorldValidationOptions = {}): string[] {
	const errors: string[] = [];
	const where = concept?.id ? `concept ${concept.id}` : "concept";
	if (!concept || typeof concept !== "object") return ["concept must be an object"];
	if (!nonEmpty(concept.id) || !ID_RE.test(concept.id)) errors.push(`${where}: invalid id`);
	if (!nonEmpty(concept.term) || !TERM_RE.test(concept.term.trim())) errors.push(`${where}: invalid term`);
	if (!nonEmpty(concept.definition)) errors.push(`${where}: definition is required`);
	if (!["defined", "proved", "taught", "observed", "unknown"].includes(concept.status)) errors.push(`${where}: invalid certainty status`);
	if (!nonEmpty(concept.source)) errors.push(`${where}: source is required`);

	if (concept.status === "taught" && concept.source !== "human") errors.push(`${where}: taught concepts must come from a human`);
	if (concept.status === "taught" && !nonEmpty(concept.approvedBy)) errors.push(`${where}: taught concepts need human approval`);
	if (concept.status === "defined" && !["charter", "human", "definition"].includes(concept.source)) {
		errors.push(`${where}: defined concepts come from the charter, a human or an agreed definition`);
	}
	if (!options.allowDraft && (concept.status === "unknown" || !nonEmpty(concept.definition))) {
		errors.push(`${where}: unknown or empty concepts cannot be active teaching`);
	}
	if (concept.relations) {
		for (const rel of concept.relations) {
			if (!WORLD_RELATIONS.includes(rel.type)) errors.push(`${where}: unknown relation ${String(rel.type)}`);
			if (!nonEmpty(rel.target)) errors.push(`${where}: relation target is required`);
		}
	}
	if (concept.parts) for (const part of concept.parts) if (!nonEmpty(part)) errors.push(`${where}: empty part`);
	if (concept.examples) for (const ex of concept.examples) if (!nonEmpty(ex)) errors.push(`${where}: empty example`);
	if (concept.nonExamples) for (const ex of concept.nonExamples) if (!nonEmpty(ex)) errors.push(`${where}: empty non-example`);
	if (concept.failureModes) for (const failure of concept.failureModes) if (!nonEmpty(failure)) errors.push(`${where}: empty failure mode`);
	if (concept.questions) for (const q of concept.questions) if (!nonEmpty(q)) errors.push(`${where}: empty question`);
	return errors;
}

export function validateWorldPack(pack: WorldPack, options: WorldValidationOptions = {}): string[] {
	const errors: string[] = [];
	if (!pack || typeof pack !== "object") return ["world pack must be an object"];
	if (!nonEmpty(pack.id) || !ID_RE.test(pack.id)) errors.push("world pack: invalid id");
	if (!Number.isInteger(pack.version) || pack.version < 1) errors.push("world pack: version must be a positive integer");
	if (!["draft", "approved"].includes(pack.status)) errors.push("world pack: status must be draft or approved");
	if (pack.status !== "approved" && !options.allowDraft) errors.push("world pack: draft packs cannot be active teaching");
	if (pack.status === "approved") {
		if (pack.source !== "human") errors.push("world pack: approved packs must be human-approved");
		if (!nonEmpty(pack.approvedBy)) errors.push("world pack: approvedBy is required");
		if (!nonEmpty(pack.approvedAt)) errors.push("world pack: approvedAt is required");
	}
	if (!Array.isArray(pack.concepts) || pack.concepts.length === 0) {
		errors.push("world pack: at least one concept is required");
		return errors;
	}
	const seenIds = new Set<string>();
	const seenTerms = new Set<string>();
	for (const concept of pack.concepts) {
		errors.push(...validateWorldConcept(concept, options));
		if (concept?.id) {
			if (seenIds.has(concept.id)) errors.push(`duplicate concept id: ${concept.id}`);
			seenIds.add(concept.id);
		}
		const term = concept?.term?.trim().toLowerCase();
		if (term) {
			if (seenTerms.has(term)) errors.push(`duplicate concept term: ${concept.term}`);
			seenTerms.add(term);
		}
	}
	return errors;
}

export function isActiveWorldPack(pack: WorldPack): boolean {
	return pack?.status === "approved" && validateWorldPack(pack).length === 0;
}

export function findWorldConcept(pack: WorldPack, idOrTerm: string): WorldConcept | null {
	const needle = idOrTerm.trim().toLowerCase();
	if (!needle) return null;
	return (
		pack.concepts.find((c) => c.id.toLowerCase() === needle || c.term.toLowerCase() === needle) ?? null
	);
}

export type ConceptExplanation = {
	id: string;
	term: string;
	certainty: CertaintyLevel;
	definition: string;
	why: string | null;
	how: string | null;
	without: string | null;
	alternatives: string[];
	failureModes: string[];
	examples: string[];
	nonExamples: string[];
	questions: string[];
};

export function explainWorldConcept(concept: WorldConcept): ConceptExplanation {
	return {
		id: concept.id,
		term: concept.term,
		certainty: concept.status,
		definition: concept.definition,
		why: concept.why ?? null,
		how: concept.how ?? null,
		without: concept.without ?? null,
		alternatives: (concept.relations ?? []).filter((r) => r.type === "alternative").map((r) => r.target),
		failureModes: concept.failureModes ?? [],
		examples: concept.examples ?? [],
		nonExamples: concept.nonExamples ?? [],
		questions: concept.questions ?? []
	};
}

export function unknownWorldAnswer(term: string): { status: "unknown"; concept: string; term: string; question: string } {
	return {
		status: "unknown",
		concept: term,
		term,
		question: `What is "${term}" in the digital world, and which concept or relation should I learn for it?`
	};
}

export function answerWorldLookup(pack: WorldPack, idOrTerm: string): ConceptExplanation | ReturnType<typeof unknownWorldAnswer> {
	if (!isActiveWorldPack(pack)) return unknownWorldAnswer(idOrTerm);
	const concept = findWorldConcept(pack, idOrTerm);
	return concept ? explainWorldConcept(concept) : unknownWorldAnswer(idOrTerm);
}

export const WORLD_ASPECTS = [
	"what",
	"why",
	"how",
	"without",
	"alternatives",
	"failures",
	"examples",
	"non-examples",
	"questions"
] as const;

export type WorldAspect = (typeof WORLD_ASPECTS)[number];

export type WorldQuestion = {
	concept: string;
	aspect?: WorldAspect;
};

export type WorldAnswer =
	| {
			status: "known";
			concept: string;
			term: string;
			aspect: WorldAspect;
			answer: string;
			certainty: CertaintyLevel;
			explanation: ConceptExplanation;
	  }
	| { status: "unknown"; concept: string; question: string };

export function isWorldAspect(value: unknown): value is WorldAspect {
	return typeof value === "string" && (WORLD_ASPECTS as readonly string[]).includes(value);
}

export function answerWorldQuestion(packs: WorldPack[], question: WorldQuestion): WorldAnswer {
	const conceptName = typeof question?.concept === "string" ? question.concept.trim() : "";
	const aspect = question?.aspect ?? "what";
	if (!conceptName || !isWorldAspect(aspect)) {
		return {
			status: "unknown",
			concept: conceptName,
			question: "Tell me the exact concept name and what you want to know: what, why, how, without, alternatives, failures, examples or questions."
		};
	}
	let found: WorldConcept | null = null;
	for (const pack of packs ?? []) {
		if (!isActiveWorldPack(pack)) continue;
		found = findWorldConcept(pack, conceptName);
		if (found) break;
	}
	if (!found) return unknownWorldAnswer(conceptName);
	const explanation = explainWorldConcept(found);
	let answer: string | null = null;
	switch (aspect) {
		case "what":
			answer = explanation.definition;
			break;
		case "why":
			answer = explanation.why;
			break;
		case "how":
			answer = explanation.how;
			break;
		case "without":
			answer = explanation.without;
			break;
		case "alternatives":
			answer = explanation.alternatives.length ? explanation.alternatives.join(", ") : null;
			break;
		case "failures":
			answer = explanation.failureModes.length ? explanation.failureModes.join("; ") : null;
			break;
		case "examples":
			answer = explanation.examples.length ? explanation.examples.join("; ") : null;
			break;
		case "non-examples":
			answer = explanation.nonExamples.length ? explanation.nonExamples.join("; ") : null;
			break;
		case "questions":
			answer = explanation.questions.length ? explanation.questions.join("; ") : null;
			break;
	}
	if (!answer) {
		return {
			status: "unknown",
			concept: conceptName,
			question: `I do not yet know the ${aspect} of "${explanation.term}". What should I learn for it?`
		};
	}
	return {
		status: "known",
		concept: found.id,
		term: found.term,
		aspect,
		answer,
		certainty: found.status,
		explanation
	};
}
