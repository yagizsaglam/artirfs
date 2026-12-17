import { describe, it, expect } from "vitest";
import { collectCauseEvidence, comparePageModels, describePageModel, findHandlerBindings, findSourceMatches, findVisualElements, summarizeInteraction, traceReadingElement, type RenderedPageModel } from "./reading.ts";

const page: RenderedPageModel = {
	url: "http://localhost/",
	title: "artirfs",
	viewport: { width: 1440, height: 1000 },
	controls: [
		{ tag: "textarea", id: null, role: null, type: null, label: "talk to artirfs", href: null, disabled: false, rect: { x: 552, y: 584, width: 334, height: 22 }, classes: "" },
		{ tag: "a", id: null, role: null, type: null, label: "Legal", href: "/legal", disabled: false, rect: { x: 43, y: 942, width: 29, height: 14 }, classes: "" }
	],
	landmarks: [
		{ tag: "form", role: null, id: null, classes: "talk", label: "", rect: { x: 529, y: 573, width: 380, height: 44 } },
		{ tag: "div", role: "img", id: "mark", classes: "", label: "artirfs", rect: { x: 625, y: 462, width: 189, height: 74 } }
	],
	headings: [],
	images: []
};

describe("reading model — visual element lookup from observed page", () => {
	it("finds a single observed control by label", () => {
		const r = findVisualElements(page, "Legal");
		expect(r.status).toBe("found");
		expect(r.matches[0].kind).toBe("control");
		expect(r.matches[0].href).toBe("/legal");
		expect(r.certainty).toBe("observed");
	});

	it("returns ambiguous matches and asks which element", () => {
		const r = findVisualElements(page, "talk");
		expect(r.status).toBe("ambiguous");
		expect(r.matches.some((m) => m.kind === "control")).toBe(true);
		expect(r.matches.some((m) => m.kind === "landmark")).toBe(true);
		expect(r.question).toContain("Which one");
	});

	it("returns unknown + question when the element was not observed", () => {
		const r = findVisualElements(page, "checkout");
		expect(r.status).toBe("unknown");
		expect(r.question).toContain("checkout");
		expect(findVisualElements(page, "").status).toBe("unknown");
	});

	it("summarizes page observation without claiming meaning of controls", () => {
		const s = describePageModel(page);
		expect(s.counts.controls).toBe(2);
		expect(s.counts.landmarks).toBe(2);
		expect(s.certainty).toBe("observed");
		expect(s.note).toContain("does not yet explain");
	});
});

describe("reading model — source locator (read-only)", () => {
	it("finds source lines and reports file/line without executing code", () => {
		const hits = findSourceMatches(
			[
				{ path: "a.svelte", text: "const x = 1;\n<form class=\"talk\">\n</form>" },
				{ path: "b.ts", text: "export const label = 'Legal';" }
			],
			"talk"
		);
		expect(hits).toEqual([{ file: "a.svelte", line: 2, text: '<form class="talk">' }]);
		expect(findSourceMatches([], "talk")).toEqual([]);
		expect(findSourceMatches([{ path: "a", text: "x" }], "")).toEqual([]);
	});
});

describe("reading model — viewport comparison", () => {
	it("records moved, only-A and only-B controls without explaining causes", () => {
		const mobile: RenderedPageModel = {
			url: "http://localhost/",
			viewport: { width: 390, height: 844 },
			controls: [
				{ ...page.controls![0], rect: { x: 30, y: 600, width: 320, height: 30 } },
				{ tag: "button", id: "menu", role: null, type: "button", label: "menu", href: null, disabled: false, rect: { x: 10, y: 10, width: 40, height: 30 }, classes: "" }
			],
			landmarks: [],
			headings: []
		};
		const cmp = comparePageModels(page, mobile);
		const legal = cmp.controls.find((c) => c.label === "Legal");
		expect(legal?.inA).toBe(true);
		expect(legal?.inB).toBe(false);
		const talk = cmp.controls.find((c) => c.label === "talk to artirfs");
		expect(talk?.moved).toBe(true);
		expect(cmp.onlyB).toContain("button||menu");
		expect(cmp.note).toContain("not yet explained");
	});
});

describe("reading trace — element to source bindings and interactions", () => {
	const sources = [
		{
			path: "apps/web/src/routes/+page.svelte",
			text: [
				"<form class=\"talk\" onsubmit={submitIdea}>",
				"  <textarea placeholder=\"talk to artirfs\" onfocus={() => (talkFocused = true)} onblur={() => (talkFocused = false)}></textarea>",
				"</form>",
				"<nav class=\"site-links\"><a href=\"/legal\">Legal</a></nav>"
			].join("\n")
		},
		{ path: "apps/web/src/lib/design.ts", text: "const legal = 'Legal';" }
	];
	const tracedPage: RenderedPageModel = {
		...page,
		interactions: [
			{
				name: "focus",
				selector: "textarea",
				before: { activeTag: "body" },
				after: { activeTag: "textarea", rect: { x: 552, y: 584, width: 334, height: 22 } }
			}
		]
	};

	it("traces a link to observed destination and nearby href binding", () => {
		const t = traceReadingElement(tracedPage, sources, "Legal");
		expect(t.status).toBe("found");
		expect(t.observedDestinations).toEqual([{ label: "Legal", href: "/legal" }]);
		expect(t.sourceHits.some((h) => h.file.endsWith("+page.svelte"))).toBe(true);
		expect(t.handlerBindings.some((b) => b.text.includes('href="/legal"'))).toBe(true);
		expect(t.question).toBeNull();
	});

	it("asks when a query is ambiguous and still reports observations", () => {
		const t = traceReadingElement(tracedPage, sources, "talk");
		expect(t.status).toBe("ambiguous");
		expect(t.question).toContain("Which one");
		expect(t.sourceHits.length).toBeGreaterThan(0);
	});

	it("attaches observed focus interaction for the textarea and claims no cause", () => {
		const t = traceReadingElement(tracedPage, sources, { tag: "textarea" });
		expect(t.status).toBe("found");
		expect(t.observedInteractions).toHaveLength(1);
		expect(t.observedInteractions[0].name).toBe("focus");
		expect(t.handlerBindings.some((b) => b.text.includes("onfocus"))).toBe(true);
		expect(t.note).toContain("does not prove");
	});

	it("finds handler bindings around hits and deduplicates lines", () => {
		const hits = [{ file: "apps/web/src/routes/+page.svelte", line: 2, text: "textarea" }];
		const bindings = findHandlerBindings(sources, hits, { radius: 3 });
		expect(bindings.some((b) => b.text.includes("onfocus"))).toBe(true);
		expect(new Set(bindings.map((b) => `${b.file}:${b.line}`)).size).toBe(bindings.length);
	});

	it("returns unknown + question for an absent element", () => {
		const t = traceReadingElement(tracedPage, sources, "checkout");
		expect(t.status).toBe("unknown");
		expect(t.question).toContain("checkout");
	});
});

describe("reading cause evidence — candidates, not proven causes", () => {
	it("collects evidence hits per query and summarizes interaction changes", () => {
		const sources = [
			{ path: "a.svelte", text: "class:expanded={talkFocused}\n.talk.expanded { width: var(--talk-expanded-width); }" }
		];
		const evidence = collectCauseEvidence(sources, [
			{ label: "expanded class", query: "class:expanded", kind: "handler" },
			{ label: "expanded css", query: ".talk.expanded", kind: "style" }
		]);
		expect(evidence).toHaveLength(2);
		expect(evidence[0].hits[0].line).toBe(1);
		expect(evidence[1].hits[0].line).toBe(2);
		const summary = summarizeInteraction({
			name: "type-without-submit",
			selector: "textarea",
			before: { activeTag: "textarea", container: { classes: "talk", rect: { x: 1, y: 2, width: 10, height: 20 } }, rect: { x: 3, y: 4, width: 5, height: 6 } },
			after: { activeTag: "textarea", container: { classes: "talk expanded", rect: { x: 0, y: 2, width: 100, height: 20 } }, rect: { x: 3, y: 4, width: 50, height: 6 } }
		});
		expect(summary.containerClassesBefore).toBe("talk");
		expect(summary.containerClassesAfter).toBe("talk expanded");
		expect(summary.containerRectChanged).toBe(true);
		expect(summary.rectChanged).toBe(true);
	});
});
