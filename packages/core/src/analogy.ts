import type { CertaintyLevel } from "./charter.ts";
import { WORLD_RELATIONS, type WorldRelation } from "./world.ts";

export type AnalogyConcept = {
	id: string;
	term: string;
	status: CertaintyLevel;
	definition: string;
	essentialRoles: Record<string, string>;
	optionalRoles?: Record<string, string>;
	relations?: WorldRelation[];
	examples?: string[];
	nonExamples?: string[];
	questions?: string[];
	source: string;
	approvedBy?: string;
	approvedAt?: string;
	licence?: string;
};

export type AnalogyPack = {
	id: string;
	version: number;
	status: "draft" | "approved";
	source?: "human";
	approvedBy?: string;
	approvedAt?: string;
	note?: string;
	concepts: AnalogyConcept[];
};

export type AnalogyValidationOptions = { allowDraft?: boolean };

export type ObservedInstance = {
	name: string;
	roles: Record<string, string | null>;
	relations?: { type: string; target: string }[];
};

export type AnalogyDecision = "known" | "partial" | "ambiguous" | "unknown";

export type AnalogyCandidate = {
	id: string;
	term: string;
	certainty: CertaintyLevel;
	essentialMatched: { role: string; value: string }[];
	essentialUnknown: string[];
	essentialNotObserved: string[];
	essentialDiffered: string[];
	differences: string[];
	unknowns: string[];
	rolesMatched: { role: string; value: string }[];
};

export type AnalogyResult = {
	instance: string;
	decision: AnalogyDecision;
	certainty: CertaintyLevel;
	candidates: { id: string; term: string; certainty: CertaintyLevel }[];
	matches: string[];
	differences: string[];
	unknowns: string[];
	question: string | null;
	explanation: string;
};

const ID_RE = /^[a-z][a-z0-9-]{1,60}$/;
const ROLE_RE = /^[a-zA-Z][a-zA-Z0-9 _-]{0,60}$/;

function nonEmpty(value: unknown): value is string {
	return typeof value === "string" && value.trim().length > 0;
}

function norm(value: string): string {
	return value.trim().toLowerCase().replace(/\s+/g, " ");
}

function isUnknown(value: string | null | undefined): boolean {
	return value === null || value === undefined || !nonEmpty(value) || norm(value) === "unknown";
}

function validateRoleMap(map: Record<string, string> | undefined, label: string, required: boolean): string[] {
	const errors: string[] = [];
	if (!map || typeof map !== "object" || Array.isArray(map)) {
		if (required) errors.push(`${label}: role map is required`);
		return errors;
	}
	const entries = Object.entries(map);
	if (required && entries.length === 0) errors.push(`${label}: at least one essential role is required`);
	for (const [key, value] of entries) {
		if (!ROLE_RE.test(key)) errors.push(`${label}: invalid role name ${key}`);
		if (!nonEmpty(value)) errors.push(`${label}: role ${key} needs a value`);
	}
	return errors;
}

export function validateAnalogyConcept(concept: AnalogyConcept, options: AnalogyValidationOptions = {}): string[] {
	const errors: string[] = [];
	if (!concept || typeof concept !== "object") return ["analogy concept must be an object"];
	const where = concept?.id ? `concept ${concept.id}` : "concept";
	if (!nonEmpty(concept.id) || !ID_RE.test(concept.id)) errors.push(`${where}: invalid id`);
	if (!nonEmpty(concept.term)) errors.push(`${where}: term is required`);
	if (!nonEmpty(concept.definition)) errors.push(`${where}: definition is required`);
	if (!["defined", "proved", "taught", "observed", "unknown"].includes(concept.status)) errors.push(`${where}: invalid certainty status`);
	if (!nonEmpty(concept.source)) errors.push(`${where}: source is required`);
	if (concept.status === "taught" && concept.source !== "human") errors.push(`${where}: taught concepts must come from a human`);
	if (concept.status === "taught" && !nonEmpty(concept.approvedBy)) errors.push(`${where}: taught concepts need human approval`);
	if (concept.status === "defined" && !["charter", "human", "definition"].includes(concept.source)) {
		errors.push(`${where}: defined concepts come from the charter, a human or an agreed definition`);
	}
	if (!options.allowDraft && concept.status === "unknown") errors.push(`${where}: unknown concepts cannot be active teaching`);
	errors.push(...validateRoleMap(concept.essentialRoles, `${where} essentialRoles`, true));
	errors.push(...validateRoleMap(concept.optionalRoles, `${where} optionalRoles`, false));
	if (concept.relations) {
		for (const rel of concept.relations) {
			if (!WORLD_RELATIONS.includes(rel.type)) errors.push(`${where}: unknown relation ${String(rel.type)}`);
			if (!nonEmpty(rel.target)) errors.push(`${where}: relation target is required`);
		}
	}
	return errors;
}

export function validateAnalogyPack(pack: AnalogyPack, options: AnalogyValidationOptions = {}): string[] {
	const errors: string[] = [];
	if (!pack || typeof pack !== "object") return ["analogy pack must be an object"];
	if (!nonEmpty(pack.id) || !ID_RE.test(pack.id)) errors.push("analogy pack: invalid id");
	if (!Number.isInteger(pack.version) || pack.version < 1) errors.push("analogy pack: version must be a positive integer");
	if (!["draft", "approved"].includes(pack.status)) errors.push("analogy pack: status must be draft or approved");
	if (pack.status !== "approved" && !options.allowDraft) errors.push("analogy pack: draft packs cannot be active teaching");
	if (pack.status === "approved") {
		if (pack.source !== "human") errors.push("analogy pack: approved packs must be human-approved");
		if (!nonEmpty(pack.approvedBy)) errors.push("analogy pack: approvedBy is required");
		if (!nonEmpty(pack.approvedAt)) errors.push("analogy pack: approvedAt is required");
	}
	if (!Array.isArray(pack.concepts) || pack.concepts.length === 0) {
		errors.push("analogy pack: at least one concept is required");
		return errors;
	}
	const ids = new Set<string>();
	for (const concept of pack.concepts) {
		errors.push(...validateAnalogyConcept(concept, options));
		if (concept?.id) {
			if (ids.has(concept.id)) errors.push(`duplicate concept id: ${concept.id}`);
			ids.add(concept.id);
		}
	}
	return errors;
}

export function isActiveAnalogyPack(pack: AnalogyPack): boolean {
	return pack?.status === "approved" && validateAnalogyPack(pack).length === 0;
}

function compareConcept(concept: AnalogyConcept, observed: ObservedInstance): AnalogyCandidate {
	const rolesMatched: { role: string; value: string }[] = [];
	const essentialMatched: { role: string; value: string }[] = [];
	const essentialUnknown: string[] = [];
	const essentialNotObserved: string[] = [];
	const essentialDiffered: string[] = [];
	const differences: string[] = [];
	const unknowns: string[] = [];

	const compareRole = (role: string, expected: string, essential: boolean) => {
		const roles = observed.roles ?? {};
		if (!(role in roles)) {
			if (essential) essentialNotObserved.push(role);
			return;
		}
		const actual = roles[role];
		if (isUnknown(actual)) {
			const line = `${role}: observed value is unknown; taught value is "${expected}"`;
			if (essential) essentialUnknown.push(line);
			else unknowns.push(line);
			return;
		}
		if (norm(actual as string) === norm(expected)) {
			rolesMatched.push({ role, value: expected });
			if (essential) essentialMatched.push({ role, value: expected });
		} else {
			if (essential) essentialDiffered.push(role);
			differences.push(`${role}: observed "${actual}" differs from taught "${expected}"`);
		}
	};

	for (const [role, expected] of Object.entries(concept.essentialRoles)) compareRole(role, expected, true);
	for (const [role, expected] of Object.entries(concept.optionalRoles ?? {})) {
		if (role in (observed.roles ?? {})) compareRole(role, expected, false);
	}

	if (observed.relations?.length) {
		for (const rel of concept.relations ?? []) {
			const sameType = observed.relations.filter((r) => norm(r.type) === norm(rel.type));
			if (sameType.length === 0) continue;
			if (sameType.some((r) => norm(r.target) === norm(rel.target))) {
				rolesMatched.push({ role: `relation:${rel.type}`, value: rel.target });
			} else {
				differences.push(`relation ${rel.type}: observed "${sameType.map((r) => r.target).join(", ")}" differs from taught "${rel.target}"`);
			}
		}
	}

	return {
		id: concept.id,
		term: concept.term,
		certainty: concept.status,
		essentialMatched,
		essentialUnknown,
		essentialNotObserved,
		essentialDiffered,
		differences,
		unknowns,
		rolesMatched
	};
}

export function matchAnalogy(packs: AnalogyPack[], observed: ObservedInstance): AnalogyResult {
	const name = nonEmpty(observed?.name) ? observed.name.trim() : "(unnamed)";
	if (!observed || typeof observed !== "object" || !observed.roles || typeof observed.roles !== "object") {
		return {
			instance: name,
			decision: "unknown",
			certainty: "unknown",
			candidates: [],
			matches: [],
			differences: [],
			unknowns: ["No observed roles were given."],
			question: "What roles or relations does this new thing have, and what is unknown?",
			explanation: "I cannot compare something with no described roles or relations."
		};
	}

	const activeConcepts: AnalogyConcept[] = [];
	for (const pack of packs ?? []) {
		if (!isActiveAnalogyPack(pack)) continue;
		activeConcepts.push(...pack.concepts);
	}

	const candidatesFull: { concept: AnalogyConcept; candidate: AnalogyCandidate }[] = [];
	let bestDifferences = 0;
	for (const concept of activeConcepts) {
		const candidate = compareConcept(concept, observed);
		if (
			candidate.essentialMatched.length > 0 &&
			candidate.essentialDiffered.length === 0 &&
			candidate.essentialNotObserved.length === 0
		) {
			candidatesFull.push({ concept, candidate });
		}
	}

	if (candidatesFull.length === 0) {
		return {
			instance: name,
			decision: "unknown",
			certainty: "unknown",
			candidates: [],
			matches: [],
			differences: [],
			unknowns: ["No taught concept matched an essential role."],
			question: `What is "${name}"? I do not know a human-taught concept with those essential roles yet.`,
			explanation: `I do not know "${name}" as a version of anything I have been taught. Please teach me or clarify its roles.`
		};
	}

	const candidates = candidatesFull.map(({ concept, candidate }) => ({
		id: candidate.id,
		term: candidate.term,
		certainty: candidate.certainty
	}));

	if (candidatesFull.length > 1) {
		const names = candidatesFull.map(({ candidate }) => candidate.term).join(" / ");
		return {
			instance: name,
			decision: "ambiguous",
			certainty: "unknown",
			candidates,
			matches: candidatesFull.map(({ candidate }) => `Partly another version of ${candidate.term}: matches ${candidate.essentialMatched.map((m) => `${m.role}=${m.value}`).join(", ")}.`),
			differences: [...new Set(candidatesFull.flatMap(({ candidate }) => candidate.differences))],
			unknowns: [...new Set(candidatesFull.flatMap(({ candidate }) => [...candidate.essentialUnknown, ...candidate.unknowns]))],
			question: `This partly matches ${names}. Which one matters most here, or which roles are essential?`,
			explanation: `I know parts of "${name}", but it is another version of more than one thing I know: ${names}. I will not force one label.`
		};
	}

	const { concept, candidate } = candidatesFull[0];
	bestDifferences = candidate.differences.length;
	const allUnknowns = [...candidate.essentialUnknown, ...candidate.unknowns];
	const decision: AnalogyDecision = candidate.essentialUnknown.length > 0 ? "partial" : "known";
	const matches = [
		`Another version of ${concept.term}: ${candidate.essentialMatched.map((m) => `${m.role}=${m.value}`).join(", ")}.`,
		...(candidate.rolesMatched.filter((m) => !candidate.essentialMatched.some((e) => e.role === m.role)).map((m) => `${m.role}=${m.value}`))
	];
	const explanation =
		decision === "known"
			? `I know this part: it is another version of ${concept.term}, because its essential roles match.${bestDifferences ? " Some parts differ." : ""}${allUnknowns.length ? " Some parts are still unknown." : ""}`
			: `I partly know this: it matches ${candidate.essentialMatched.length} essential role(s) of ${concept.term}, but some essential roles are unknown.`;
	const question =
		decision === "partial"
			? `Is this another version of ${concept.term}? I still do not know: ${candidate.essentialUnknown.join("; ")}.`
			: allUnknowns.length > 0
				? `I know it is another version of ${concept.term}, but I do not yet know: ${allUnknowns.join("; ")}.`
				: null;
	return {
		instance: name,
		decision,
		certainty: decision === "known" ? concept.status : "unknown",
		candidates,
		matches,
		differences: candidate.differences,
		unknowns: allUnknowns,
		question,
		explanation
	};
}
