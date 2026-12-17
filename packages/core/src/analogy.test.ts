import { describe, it, expect } from "vitest";
import {
	isActiveAnalogyPack,
	matchAnalogy,
	validateAnalogyPack,
	type AnalogyPack
} from "./analogy.ts";

const pack: AnalogyPack = {
	id: "test-controls",
	version: 1,
	status: "approved",
	source: "human",
	approvedBy: "Yagiz",
	approvedAt: "2026-12-17T00:00:00Z",
	concepts: [
		{
			id: "control",
			term: "control",
			status: "defined",
			definition: "An interface element that lets a human trigger an action.",
			essentialRoles: { activator: "human", triggers: "action" },
			optionalRoles: { visibleObject: "present", feedback: "present" },
			relations: [{ type: "causes", target: "event" }],
			source: "human"
		},
		{
			id: "state-setting",
			term: "stored-state control",
			status: "taught",
			definition: "A control that changes a stored setting.",
			essentialRoles: { activator: "human", changes: "stored setting" },
			optionalRoles: { visibleObject: "present" },
			source: "human",
			approvedBy: "Yagiz"
		}
	]
};

describe("analogy matcher — another version of what I know", () => {
	it("validates approved human analogy packs and rejects drafts", () => {
		expect(validateAnalogyPack(pack)).toEqual([]);
		expect(isActiveAnalogyPack(pack)).toBe(true);
		const draft: AnalogyPack = { ...pack, status: "draft", source: undefined, approvedBy: undefined, approvedAt: undefined };
		expect(validateAnalogyPack(draft).length).toBeGreaterThan(0);
		expect(validateAnalogyPack(draft, { allowDraft: true })).toEqual([]);
		expect(isActiveAnalogyPack(draft)).toBe(false);
		expect(matchAnalogy([draft], { name: "button", roles: { activator: "human", triggers: "action" } }).decision).toBe("unknown");
	});

	it("recognizes a new thing as another version with matches, differences and unknowns", () => {
		const result = matchAnalogy([pack], {
			name: "voice command",
			roles: { activator: "human", triggers: "action", visibleObject: "absent", feedback: null },
			relations: [{ type: "causes", target: "event" }]
		});
		expect(result.decision).toBe("known");
		expect(result.candidates.map((c) => c.id)).toEqual(["control"]);
		expect(result.explanation).toContain("another version of control");
		expect(result.matches.join(" ")).toContain("activator=human");
		expect(result.differences.join(" ")).toContain("visibleObject");
		expect(result.unknowns.join(" ")).toContain("feedback");
		expect(result.question).toContain("feedback");
		expect(result.certainty).toBe("defined");
	});

	it("returns partial + ask when an essential role is unknown", () => {
		const result = matchAnalogy([pack], {
			name: "strange control",
			roles: { activator: "human", triggers: null }
		});
		expect(result.decision).toBe("partial");
		expect(result.question).toContain("triggers");
		expect(result.certainty).toBe("unknown");
	});

	it("asks instead of forcing a label when a thing partly matches two concepts", () => {
		const result = matchAnalogy([pack], {
			name: "toggle",
			roles: { activator: "human", triggers: "action", changes: "stored setting", visibleObject: "present" }
		});
		expect(result.decision).toBe("ambiguous");
		expect(result.candidates.map((c) => c.id).sort()).toEqual(["control", "state-setting"]);
		expect(result.question).toContain("Which one matters most");
		expect(result.explanation).toContain("will not force one label");
	});

	it("returns unknown + question for a non-example and malformed observations", () => {
		const non = matchAnalogy([pack], { name: "paragraph", roles: { activator: "none", triggers: "nothing" } });
		expect(non.decision).toBe("unknown");
		expect(non.question).toContain("paragraph");
		const empty = matchAnalogy([pack], { name: "x", roles: null as never });
		expect(empty.decision).toBe("unknown");
		expect(empty.question).toContain("roles");
	});
});
