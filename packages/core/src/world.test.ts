import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
	ONTOLOGY_PRIMITIVES,
	WORLD_RELATIONS,
	answerWorldLookup,
	answerWorldQuestion,
	explainWorldConcept,
	findWorldConcept,
	isActiveWorldPack,
	unknownWorldAnswer,
	validateWorldPack,
	type WorldPack
} from "./world.ts";
import { createQuestionQueue, validateAnswerInput, validateOpenQuestion } from "./questions.ts";

const approvedConcept = {
	id: "button",
	term: "button",
	status: "defined" as const,
	definition: "An interface control representing one specific human-triggerable action.",
	why: "It makes an action discoverable and creates a clear moment of intent.",
	how: "Event → permission check → action → feedback.",
	without: "Use a link, toggle, keyboard shortcut, API call or automatic trigger.",
	relations: [
		{ type: "alternative" as const, target: "keyboard shortcut" },
		{ type: "causes" as const, target: "event" }
	],
	examples: ["Sign-in button"],
	nonExamples: ["Plain paragraph"],
	failureModes: ["Ambiguous label", "No feedback"],
	questions: ["What happens on press?"],
	source: "human"
};

const approvedPack: WorldPack = {
	id: "test-world",
	version: 1,
	status: "approved",
	source: "human",
	approvedBy: "Yagiz",
	approvedAt: "2026-12-17T00:00:00Z",
	concepts: [approvedConcept]
};

describe("world seed ontology and pack validation", () => {
	it("exposes the first-principles ontology and relations", () => {
		for (const primitive of ["entity", "state", "event", "action", "agent", "goal", "permission", "interface"] as const) {
			expect(ONTOLOGY_PRIMITIVES).toContain(primitive);
		}
		expect(ONTOLOGY_PRIMITIVES).toContain("unknown");
		expect(WORLD_RELATIONS).toContain("alternative");
		expect(WORLD_RELATIONS).toContain("causes");
	});

	it("accepts a human-approved active pack and explains concepts", () => {
		expect(validateWorldPack(approvedPack)).toEqual([]);
		expect(isActiveWorldPack(approvedPack)).toBe(true);
		const found = findWorldConcept(approvedPack, "button");
		expect(found?.id).toBe("button");
		expect(explainWorldConcept(found!).alternatives).toEqual(["keyboard shortcut"]);
		const result = answerWorldLookup(approvedPack, "button");
		expect("definition" in result).toBe(true);
		if ("definition" in result) {
			expect(result.why).toContain("discoverable");
			expect(result.without).toContain("keyboard shortcut");
		}
	});

	it("rejects drafts as active teaching until human approval", () => {
		const draft: WorldPack = { ...approvedPack, status: "draft", source: undefined, approvedBy: undefined, approvedAt: undefined };
		expect(validateWorldPack(draft).length).toBeGreaterThan(0);
		expect(isActiveWorldPack(draft)).toBe(false);
		expect(validateWorldPack(draft, { allowDraft: true })).toEqual([]);
		const lookup = answerWorldLookup(draft, "button");
		expect(lookup.status).toBe("unknown");
		expect("question" in lookup).toBe(true);
	});

	it("requires human approval for taught concepts and pack approval", () => {
		const taught: WorldPack = {
			...approvedPack,
			concepts: [{ ...approvedConcept, status: "taught", source: "machine" }]
		};
		expect(validateWorldPack(taught).join(" ")).toContain("human");
		const noApprover: WorldPack = { ...approvedPack, approvedBy: "" };
		expect(validateWorldPack(noApprover).join(" ")).toContain("approvedBy");
	});

	it("answers unknown concepts with a question instead of guessing", () => {
		const miss = answerWorldLookup(approvedPack, "quantum flux");
		expect(miss).toEqual(unknownWorldAnswer("quantum flux"));
		expect(miss.status).toBe("unknown");
	});

	it("validates the draft world seed file without activating it", () => {
		const file = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../../../docs/teaching/world/world-seed.draft.json");
		const data = JSON.parse(fs.readFileSync(file, "utf8")) as WorldPack;
		expect(data.status).toBe("draft");
		expect(validateWorldPack(data, { allowDraft: true })).toEqual([]);
		expect(isActiveWorldPack(data)).toBe(false);
		expect(data.concepts.some((c) => c.id === "button")).toBe(true);
		const button = data.concepts.find((c) => c.id === "button")!;
		expect(button.definition).toContain("interface control");
		expect(button.without).toContain("keyboard shortcut");
	});
});

describe("human question queue — ask when unknown, never invent", () => {
	it("adds open questions and keeps them visibly unknown until a human answers", () => {
		const queue = createQuestionQueue();
		const q = queue.add({ question: "What is a server?", context: "world seed", askedAt: "2026-12-17T00:00:00Z" });
		expect(q.id).toBe("q-1");
		expect(q.status).toBe("open");
		expect(queue.open()).toHaveLength(1);
		expect(queue.answered()).toHaveLength(0);
		expect(validateOpenQuestion(q)).toEqual([]);
	});

	it("requires a human answer and marks the question answered", () => {
		const queue = createQuestionQueue();
		const q = queue.add({ question: "Why does a button exist?" });
		expect(() => queue.answer(q.id, { answer: "Because...", answeredBy: "ai", source: "machine" } as never)).toThrow();
		expect(() => queue.answer(q.id, { answer: "Because...", answeredBy: "", source: "human" })).toThrow();
		expect(validateAnswerInput({ answer: "", answeredBy: "Yagiz", source: "human" }).length).toBeGreaterThan(0);
		expect(validateAnswerInput({ answer: "An interface control", answeredBy: "", source: "human" }).length).toBeGreaterThan(0);
		const answered = queue.answer(q.id, {
			answer: "Because it makes an action discoverable and creates a moment of intent.",
			answeredBy: "Yagiz",
			source: "human",
			answeredAt: "2026-12-17T00:00:00Z",
			certainty: "taught"
		});
		expect(answered.status).toBe("answered");
		expect(answered.source).toBe("human");
		expect(answered.certainty).toBe("taught");
		expect(validateOpenQuestion(answered)).toEqual([]);
		expect(queue.open()).toHaveLength(0);
		expect(queue.answered()).toHaveLength(1);
		expect(() => queue.answer(q.id, { answer: "Again", answeredBy: "Yagiz", source: "human" })).toThrow();
	});

	it("rejects malformed question objects", () => {
		expect(validateOpenQuestion({ id: "", question: "", status: "open", askedAt: "" } as never).length).toBeGreaterThan(0);
		expect(validateOpenQuestion({ id: "q-1", question: "Why?", status: "answered", askedAt: "x" } as never).length).toBeGreaterThan(0);
	});
});

describe("active charter-world pack and world questions", () => {
	it("loads and validates the approved charter-world pack, and keeps the draft world seed inactive", () => {
		const dir = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../../../docs/teaching/world");
		const charter = JSON.parse(fs.readFileSync(path.join(dir, "charter-world.json"), "utf8")) as WorldPack;
		expect(charter.status).toBe("approved");
		expect(validateWorldPack(charter)).toEqual([]);
		expect(isActiveWorldPack(charter)).toBe(true);
		expect(charter.concepts.some((c) => c.id === "artirfs")).toBe(true);
		const draft = JSON.parse(fs.readFileSync(path.join(dir, "world-seed.draft.json"), "utf8")) as WorldPack;
		expect(isActiveWorldPack(draft)).toBe(false);
		const answer = answerWorldQuestion([charter, draft], { concept: "artirfs", aspect: "why" });
		expect(answer.status).toBe("known");
		if (answer.status === "known") {
			expect(answer.answer).toContain("digital person/entity");
			expect(answer.certainty).toBe("defined");
		}
		const draftOnly = answerWorldQuestion([charter, draft], { concept: "button", aspect: "what" });
		expect(draftOnly.status).toBe("unknown");
		expect("question" in draftOnly).toBe(true);
	});

	it("explains what/why/how/without only when the concept has been taught; otherwise asks", () => {
		const dir = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../../../docs/teaching/world");
		const charter = JSON.parse(fs.readFileSync(path.join(dir, "charter-world.json"), "utf8")) as WorldPack;
		const known = answerWorldQuestion([charter], { concept: "free forever", aspect: "without" });
		expect(known.status).toBe("known");
		if (known.status === "known") expect(known.answer).toContain("locked paid product");
		const notTaught = answerWorldQuestion([charter], { concept: "artirfs", aspect: "how" });
		expect(notTaught.status).toBe("unknown");
		const badAspect = answerWorldQuestion([charter], { concept: "artirfs", aspect: "nonsense" as never });
		expect(badAspect.status).toBe("unknown");
	});
});
