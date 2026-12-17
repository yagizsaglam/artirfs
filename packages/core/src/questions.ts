import type { CertaintyLevel } from "./charter.ts";

export type OpenQuestionStatus = "open" | "answered";

export type OpenQuestion = {
	id: string;
	question: string;
	context?: string;
	status: OpenQuestionStatus;
	askedBy?: string;
	askedAt: string;
	answer?: string;
	answeredBy?: string;
	answeredAt?: string;
	source?: "human";
	certainty?: CertaintyLevel;
};

export type AddQuestionInput = {
	question: string;
	context?: string;
	askedBy?: string;
	askedAt?: string;
};

export type AnswerQuestionInput = {
	answer: string;
	answeredBy: string;
	source: "human";
	answeredAt?: string;
	certainty?: CertaintyLevel;
};

function nonEmpty(value: unknown): value is string {
	return typeof value === "string" && value.trim().length > 0;
}

export function validateOpenQuestion(q: OpenQuestion): string[] {
	const errors: string[] = [];
	if (!q || typeof q !== "object") return ["question must be an object"];
	if (!nonEmpty(q.id)) errors.push("question id is required");
	if (!nonEmpty(q.question)) errors.push("question text is required");
	if (!["open", "answered"].includes(q.status)) errors.push("question status must be open or answered");
	if (!nonEmpty(q.askedAt)) errors.push("askedAt is required");
	if (q.status === "answered") {
		if (!nonEmpty(q.answer)) errors.push("answered question needs answer text");
		if (!nonEmpty(q.answeredBy)) errors.push("answered question needs human answeredBy");
		if (q.source !== "human") errors.push("answers must come from a human");
		if (!nonEmpty(q.answeredAt)) errors.push("answeredAt is required");
	}
	return errors;
}

export function validateAnswerInput(input: AnswerQuestionInput): string[] {
	const errors: string[] = [];
	if (!input || typeof input !== "object") return ["answer must be an object"];
	if (!nonEmpty(input.answer)) errors.push("answer text is required");
	if (!nonEmpty(input.answeredBy)) errors.push("human answeredBy is required");
	if (input.source !== "human") errors.push("answers must come from a human");
	if (input.certainty && !["defined", "proved", "taught", "observed", "unknown"].includes(input.certainty)) {
		errors.push("invalid certainty level");
	}
	return errors;
}

export function createQuestionQueue(initial: OpenQuestion[] = []) {
	const items: OpenQuestion[] = initial.map((q) => ({ ...q }));
	let counter = items.reduce((max, q) => {
		const n = Number(q.id.replace(/^q-/, ""));
		return Number.isInteger(n) && n > max ? n : max;
	}, 0);

	return {
		items,
		add(input: AddQuestionInput): OpenQuestion {
			if (!nonEmpty(input?.question)) throw new Error("question text is required");
			counter += 1;
			const askedAt = input.askedAt ?? new Date().toISOString();
			const q: OpenQuestion = {
				id: `q-${counter}`,
				question: input.question.trim(),
				context: input.context?.trim() || undefined,
				status: "open",
				askedBy: input.askedBy?.trim() || "artirfs",
				askedAt
			};
			items.push(q);
			return q;
		},
		answer(id: string, input: AnswerQuestionInput): OpenQuestion {
			const existing = items.find((q) => q.id === id);
			if (!existing) throw new Error(`question not found: ${id}`);
			if (existing.status === "answered") throw new Error(`question already answered: ${id}`);
			const issues = validateAnswerInput(input);
			if (issues.length > 0) throw new Error(issues.join("; "));
			existing.status = "answered";
			existing.answer = input.answer.trim();
			existing.answeredBy = input.answeredBy.trim();
			existing.answeredAt = input.answeredAt ?? new Date().toISOString();
			existing.source = "human";
			existing.certainty = input.certainty ?? "taught";
			return existing;
		},
		open(): OpenQuestion[] {
			return items.filter((q) => q.status === "open");
		},
		answered(): OpenQuestion[] {
			return items.filter((q) => q.status === "answered");
		},
		get(id: string): OpenQuestion | undefined {
			return items.find((q) => q.id === id);
		}
	};
}

export type QuestionQueue = ReturnType<typeof createQuestionQueue>;
