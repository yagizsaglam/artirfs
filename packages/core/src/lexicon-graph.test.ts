import { describe, it, expect } from "vitest";
import { buildLexiconGraph, findLexiconCycles, findLexiconPaths, getLexiconNeighbors, lexiconGraphSummary, resolveLexiconNode } from "./lexicon-graph.ts";
import type { LexiconPack } from "./lexicon.ts";

const pack: LexiconPack = {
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
			status: "defined",
			definition: "An interface control representing one action.",
			relations: [
				{ type: "near-synonym", targetWord: "control" },
				{ type: "causes", targetWord: "event" },
				{ type: "near-synonym", targetWord: "ambiguous" }
			],
			source: "human"
		},
		{
			id: "button-fastener",
			word: "button",
			sense: "clothing fastener",
			status: "defined",
			definition: "A clothing fastener.",
			source: "human"
		},
		{
			id: "control",
			word: "control",
			sense: "interface action element",
			status: "defined",
			definition: "An interface element.",
			relations: [{ type: "leads-to", targetSense: "action" }],
			source: "human"
		},
		{
			id: "event",
			word: "event",
			sense: "something that happened",
			status: "defined",
			definition: "A signal or occurrence.",
			relations: [{ type: "causes", targetSense: "action" }],
			source: "human"
		},
		{
			id: "action",
			word: "action",
			sense: "a change performed",
			status: "defined",
			definition: "A change a system performs.",
			relations: [{ type: "causes", targetSense: "event" }],
			source: "human"
		},
		{
			id: "ambiguous",
			word: "ambiguous",
			sense: "word with two senses",
			status: "defined",
			definition: "A word with multiple senses.",
			source: "human"
		},
		{
			id: "ambiguous-alt",
			word: "ambiguous",
			sense: "second sense",
			status: "defined",
			definition: "Another sense.",
			source: "human"
		}
	]
};

describe("lexicon graph — map of language from approved senses", () => {
	it("builds nodes/edges only from approved packs and reports unresolved ambiguous word targets", () => {
		const graph = buildLexiconGraph([pack]);
		expect(graph.nodes.length).toBe(7);
		expect(getLexiconNeighbors(graph, "button-ui").some((n) => n.node.id === "control")).toBe(true);
		expect(graph.unresolved.some((u) => u.from === "button-ui" && u.targetWord === "ambiguous" && u.reason.includes("multiple senses"))).toBe(true);
		const draft = { ...pack, status: "draft" as const, source: undefined, approvedBy: undefined, approvedAt: undefined };
		expect(buildLexiconGraph([draft]).nodes.length).toBe(0);
	});

	it("asks which sense when a word is ambiguous, and unknown when absent", () => {
		const graph = buildLexiconGraph([pack]);
		const button = resolveLexiconNode(graph, "button");
		expect(button.status).toBe("needs-sense");
		const missing = resolveLexiconNode(graph, "quantum");
		expect(missing.status).toBe("unknown");
	});

	it("finds paths between word senses and returns unknown + question when no path exists", () => {
		const graph = buildLexiconGraph([pack]);
		const result = findLexiconPaths(graph, "button-ui", "action");
		expect(result.status).toBe("found");
		if (result.status === "found") {
			expect(result.paths.length).toBeGreaterThan(0);
			expect(result.paths[0].nodes[0].id).toBe("button-ui");
			expect(result.paths[0].nodes.at(-1)?.id).toBe("action");
		}
		const none = findLexiconPaths(graph, "button-ui", "ambiguous-alt");
		expect(none.status).toBe("unknown");
		if (none.status === "unknown") expect(none.question).toContain("connection");
	});

	it("detects relation cycles so circular definitions are not treated as understanding", () => {
		const graph = buildLexiconGraph([pack]);
		const cycles = findLexiconCycles(graph);
		expect(cycles.length).toBeGreaterThan(0);
		const summary = lexiconGraphSummary(graph);
		expect(summary.nodes).toBe(7);
		expect(summary.cycles).toBeGreaterThan(0);
	});
});
