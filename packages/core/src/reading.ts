export type VisualRect = { x: number; y: number; width: number; height: number };

export type VisualControl = {
	tag: string;
	id: string | null;
	role: string | null;
	type: string | null;
	label: string;
	href: string | null;
	disabled: boolean;
	rect: VisualRect;
	classes: string;
};

export type VisualLandmark = {
	tag: string;
	role: string | null;
	id: string | null;
	classes: string;
	label: string;
	rect: VisualRect;
};

export type VisualHeading = {
	tag: string;
	text: string;
	rect: VisualRect;
};

export type ObservedInteraction = {
	name: string;
	selector: string;
	before?: unknown;
	after?: unknown;
};

export type RenderedPageModel = {
	url: string;
	title?: string;
	viewport?: { width: number; height: number };
	document?: { scrollWidth: number; scrollHeight: number };
	headings?: VisualHeading[];
	controls?: VisualControl[];
	landmarks?: VisualLandmark[];
	images?: { alt?: string; src?: string; rect?: VisualRect }[];
	interactions?: ObservedInteraction[];
};

export type VisualMatchKind = "control" | "landmark" | "heading";

export type VisualMatch = {
	kind: VisualMatchKind;
	score: number;
	tag: string;
	label: string;
	id: string | null;
	classes?: string;
	href?: string | null;
	disabled?: boolean;
	rect: VisualRect;
};

export type VisualQuery = {
	text?: string;
	id?: string;
	classes?: string;
	tag?: string;
	href?: string;
};

export type VisualFindResult = {
	status: "found" | "ambiguous" | "unknown";
	matches: VisualMatch[];
	question: string | null;
	certainty: "observed";
};

function norm(value: unknown): string {
	return String(value ?? "")
		.trim()
		.toLowerCase()
		.replace(/\s+/g, " ");
}

function scoreElement(query: VisualQuery, element: { tag: string; id?: string | null; classes?: string; label?: string; text?: string; href?: string | null }): number {
	let score = 0;
	const qText = norm(query.text);
	const label = norm(element.label ?? element.text);
	const id = norm(element.id);
	const classes = norm(element.classes);
	if (query.id) {
		if (id !== norm(query.id)) return 0;
		score += 100;
	}
	if (query.tag) {
		if (norm(element.tag) !== norm(query.tag)) return 0;
		score += 40;
	}
	if (query.classes) {
		const tokens = classes.split(/\s+/).filter(Boolean);
		if (!tokens.includes(norm(query.classes))) return 0;
		score += 85;
	}
	if (query.href) {
		if (!norm(element.href).includes(norm(query.href))) return 0;
		score += 65;
	}
	if (qText) {
		if (id === qText) score += 100;
		if (label === qText) score += 95;
		if (classes.split(/\s+/).includes(qText)) score += 80;
		if (id && id !== qText && id.includes(qText)) score += 55;
		if (label && label !== qText && label.includes(qText)) score += 65;
		if (classes && !classes.split(/\s+/).includes(qText) && classes.includes(qText)) score += 50;
		if (norm(element.href).includes(qText)) score += 50;
		if (norm(element.tag) === qText) score += 30;
		if (score === 0) return 0;
	}
	if (!qText && !query.id && !query.classes && !query.tag && !query.href) return 0;
	return score;
}

export function findVisualElements(page: RenderedPageModel, query: VisualQuery | string): VisualFindResult {
	const q: VisualQuery = typeof query === "string" ? { text: query } : query ?? {};
	const texts = [q.text, q.id, q.classes, q.tag, q.href].filter((v) => typeof v === "string" && v.trim().length > 0);
	if (texts.length === 0) {
		return { status: "unknown", matches: [], question: "Which element should I look for? Describe its label, id, class, tag or link.", certainty: "observed" };
	}
	const matches: VisualMatch[] = [];
	for (const c of page.controls ?? []) {
		const score = scoreElement(q, c);
		if (score > 0) matches.push({ kind: "control", score, tag: c.tag, label: c.label, id: c.id, classes: c.classes, href: c.href, disabled: c.disabled, rect: c.rect });
	}
	for (const l of page.landmarks ?? []) {
		const score = scoreElement(q, { ...l, text: l.label });
		if (score > 0) matches.push({ kind: "landmark", score, tag: l.tag, label: l.label, id: l.id, classes: l.classes, rect: l.rect });
	}
	for (const h of page.headings ?? []) {
		const score = scoreElement(q, { tag: h.tag, text: h.text });
		if (score > 0) matches.push({ kind: "heading", score, tag: h.tag, label: h.text, id: null, rect: h.rect });
	}
	const deduped: VisualMatch[] = [];
	const seen = new Set<string>();
	for (const m of matches.sort((a, b) => b.score - a.score)) {
		const key = `${m.kind}:${m.tag}:${m.id ?? ""}:${m.label}:${m.rect.x},${m.rect.y},${m.rect.width},${m.rect.height}`;
		if (seen.has(key)) continue;
		seen.add(key);
		deduped.push(m);
	}
	if (deduped.length === 0) {
		const desc = texts.join(" / ");
		return {
			status: "unknown",
			matches: [],
			question: `I did not observe an element matching "${desc}" on this page. What element did you mean?`,
			certainty: "observed"
		};
	}
	if (deduped.length === 1) return { status: "found", matches: deduped, question: null, certainty: "observed" };
	return {
		status: "ambiguous",
		matches: deduped,
		question: `I observed ${deduped.length} elements matching "${texts.join(" / ")}". Which one do you mean: ${deduped.slice(0, 5).map((m) => `${m.kind} ${m.tag} "${m.label}"`).join(", ")}?`,
		certainty: "observed"
	};
}

export type SourceHit = {
	file: string;
	line: number;
	text: string;
};

function escapeRegExp(value: string): string {
	return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function findSourceMatches(
	sources: { path: string; text: string }[],
	query: string,
	options: { maxHits?: number; contextChars?: number } = {}
): SourceHit[] {
	const needle = typeof query === "string" ? query.trim() : "";
	if (!needle) return [];
	const maxHits = options.maxHits ?? 25;
	const contextChars = options.contextChars ?? 140;
	const re = new RegExp(escapeRegExp(needle), "i");
	const hits: SourceHit[] = [];
	for (const source of sources ?? []) {
		const lines = source.text.split(/\r?\n/);
		for (let i = 0; i < lines.length; i++) {
			if (!re.test(lines[i])) continue;
			const text = lines[i].trim();
			hits.push({
				file: source.path,
				line: i + 1,
				text: text.length > contextChars ? text.slice(0, contextChars - 1) + "…" : text
			});
			if (hits.length >= maxHits) return hits;
		}
	}
	return hits;
}

export function describePageModel(page: RenderedPageModel) {
	return {
		url: page.url,
		title: page.title ?? "",
		viewport: page.viewport ?? null,
		document: page.document ?? null,
		counts: {
			headings: page.headings?.length ?? 0,
			controls: page.controls?.length ?? 0,
			landmarks: page.landmarks?.length ?? 0,
			images: page.images?.length ?? 0
		},
		certainty: "observed" as const,
		note: "Read-only observation from the rendered page; it does not yet explain what each control does unless that is traced separately."
	};
}

export type ControlPlacement = {
	key: string;
	label: string;
	tag: string;
	href: string | null;
	inA: boolean;
	inB: boolean;
	rectA: VisualRect | null;
	rectB: VisualRect | null;
	moved: boolean;
};

export type ViewportComparison = {
	a: { url: string; viewport: { width: number; height: number } | null; document: { scrollWidth: number; scrollHeight: number } | undefined };
	b: { url: string; viewport: { width: number; height: number } | null; document: { scrollWidth: number; scrollHeight: number } | undefined };
	controls: ControlPlacement[];
	onlyA: string[];
	onlyB: string[];
	landmarksOnlyA: string[];
	landmarksOnlyB: string[];
	note: string;
};

function controlKey(c: VisualControl): string {
	return `${c.tag}|${c.href ?? ""}|${norm(c.label)}`;
}

function sameRect(a: VisualRect | null, b: VisualRect | null): boolean {
	if (!a || !b) return false;
	const close = (x: number, y: number) => Math.abs(x - y) <= 1;
	return close(a.x, b.x) && close(a.y, b.y) && close(a.width, b.width) && close(a.height, b.height);
}

export function comparePageModels(a: RenderedPageModel, b: RenderedPageModel): ViewportComparison {
	const mapA = new Map((a.controls ?? []).map((c) => [controlKey(c), c]));
	const mapB = new Map((b.controls ?? []).map((c) => [controlKey(c), c]));
	const keys = [...new Set([...mapA.keys(), ...mapB.keys()])].sort();
	const controls: ControlPlacement[] = keys.map((key) => {
		const ca = mapA.get(key) ?? null;
		const cb = mapB.get(key) ?? null;
		const ref = ca ?? cb!;
		return {
			key,
			label: ref.label,
			tag: ref.tag,
			href: ref.href,
			inA: Boolean(ca),
			inB: Boolean(cb),
			rectA: ca?.rect ?? null,
			rectB: cb?.rect ?? null,
			moved: Boolean(ca && cb && !sameRect(ca.rect, cb.rect))
		};
	});
	const onlyA = controls.filter((c) => c.inA && !c.inB).map((c) => c.key);
	const onlyB = controls.filter((c) => c.inB && !c.inA).map((c) => c.key);
	const landmarkKey = (l: VisualLandmark) => `${l.tag}|${l.id ?? ""}|${norm(l.classes)}|${norm(l.label)}`;
	const la = new Set((a.landmarks ?? []).map(landmarkKey));
	const lb = new Set((b.landmarks ?? []).map(landmarkKey));
	return {
		a: { url: a.url, viewport: a.viewport ?? null, document: a.document },
		b: { url: b.url, viewport: b.viewport ?? null, document: b.document },
		controls,
		onlyA,
		onlyB,
		landmarksOnlyA: [...la].filter((k) => !lb.has(k)),
		landmarksOnlyB: [...lb].filter((k) => !la.has(k)),
		note: "Comparison is an observation of two rendered models; a moved control is not yet explained by code/style causes."
	};
}

export type HandlerBinding = {
	file: string;
	line: number;
	text: string;
};

const HANDLER_RE = /\b(?:on(?:click|submit|focus|blur|input|change|keydown|keyup|keypress|paste|drop|mouseenter|mouseleave|pointerdown|pointerenter)\s*=|bind:(?:this|value|checked|group)|href\s*=)/;

export function findHandlerBindings(
	sources: { path: string; text: string }[],
	hits: SourceHit[],
	options: { radius?: number; maxBindings?: number } = {}
): HandlerBinding[] {
	const radius = options.radius ?? 8;
	const maxBindings = options.maxBindings ?? 30;
	const byPath = new Map((sources ?? []).map((s) => [s.path, s.text.split(/\r?\n/)]));
	const seen = new Set<string>();
	const out: HandlerBinding[] = [];
	for (const hit of hits ?? []) {
		const lines = byPath.get(hit.file);
		if (!lines) continue;
		const hitRadius = HANDLER_RE.test(hit.text) ? 0 : radius;
		const start = Math.max(0, hit.line - 1 - hitRadius);
		const end = Math.min(lines.length - 1, hit.line - 1 + hitRadius);
		for (let i = start; i <= end; i++) {
			const line = lines[i].trim();
			if (!HANDLER_RE.test(line)) continue;
			const key = `${hit.file}:${i + 1}`;
			if (seen.has(key)) continue;
			seen.add(key);
			out.push({ file: hit.file, line: i + 1, text: line.length > 140 ? line.slice(0, 139) + "…" : line });
			if (out.length >= maxBindings) return out;
		}
	}
	return out;
}

export type ReadingTrace = {
	query: VisualQuery;
	status: VisualFindResult["status"];
	certainty: "observed";
	visual: VisualFindResult;
	sourceTerms: string[];
	sourceHits: SourceHit[];
	handlerBindings: HandlerBinding[];
	observedInteractions: ObservedInteraction[];
	observedDestinations: { label: string; href: string }[];
	question: string | null;
	note: string;
};

function traceTerms(query: VisualQuery, visual: VisualFindResult): string[] {
	const terms: string[] = [];
	const add = (value: unknown) => {
		if (typeof value !== "string") return;
		const trimmed = value.trim();
		if (trimmed.length < 2) return;
		if (!terms.some((t) => t.toLowerCase() === trimmed.toLowerCase())) terms.push(trimmed);
	};
	add(query.text);
	add(query.id);
	add(query.href);
	if (typeof query.classes === "string") add(query.classes);
	for (const m of visual.matches.slice(0, 3)) {
		add(m.href);
		add(m.id);
		add(m.label);
		for (const token of String(m.classes ?? "").split(/\s+/)) {
			if (token.length >= 3 && !["the", "and", "for"].includes(token.toLowerCase())) add(token);
		}
	}
	return terms.slice(0, 8);
}

function hitPriority(hit: SourceHit): number {
	if (hit.file.endsWith("/+page.svelte") || hit.file.endsWith("/+layout.svelte")) return 0;
	if (hit.file.includes("/src/routes/")) return 1;
	if (hit.file.includes("/src/lib/")) return 2;
	return 3;
}

export function traceReadingElement(
	page: RenderedPageModel,
	sources: { path: string; text: string }[],
	query: VisualQuery | string
): ReadingTrace {
	const q: VisualQuery = typeof query === "string" ? { text: query } : query ?? {};
	const visual = findVisualElements(page, q);
	const sourceTerms = traceTerms(q, visual);
	const hitMap = new Map<string, SourceHit>();
	for (const term of sourceTerms) {
		for (const hit of findSourceMatches(sources, term, { maxHits: 12 })) {
			hitMap.set(`${hit.file}:${hit.line}`, hit);
		}
	}
	const sourceHits = [...hitMap.values()].sort((a, b) => hitPriority(a) - hitPriority(b) || a.file.localeCompare(b.file) || a.line - b.line).slice(0, 30);
	const handlerBindings = findHandlerBindings(sources, sourceHits, { radius: 8, maxBindings: 30 });
	const tags = new Set(visual.matches.map((m) => m.tag));
	const observedInteractions = (page.interactions ?? []).filter((it) => {
		if (tags.size === 0) return false;
		const sel = norm(it.selector);
		return [...tags].some((tag) => sel === tag || sel.includes(tag));
	});
	const observedDestinations = visual.matches.filter((m) => typeof m.href === "string" && m.href.length > 0).map((m) => ({ label: m.label, href: m.href! }));
	let question: string | null = visual.question;
	if (visual.status === "found" && sourceHits.length === 0) {
		question = `I observed the element but could not find "${sourceTerms.join(" / ") || "it"}" in the reachable source files. Which file should I read?`;
	}
	return {
		query: q,
		status: visual.status,
		certainty: "observed",
		visual,
		sourceTerms,
		sourceHits,
		handlerBindings,
		observedInteractions,
		observedDestinations,
		question,
		note:
			"Element, source hits, bindings and interactions are observed read-only. A nearby handler line does not prove that it causes a visual state change; causes need separate tracing/human teaching."
	};
}

export type CauseQuery = {
	label: string;
	query: string;
	kind: "state" | "handler" | "style" | "function" | "other";
};

export type CauseEvidence = {
	label: string;
	kind: CauseQuery["kind"];
	query: string;
	hits: SourceHit[];
};

export function collectCauseEvidence(
	sources: { path: string; text: string }[],
	queries: CauseQuery[],
	options: { maxHitsPerQuery?: number } = {}
): CauseEvidence[] {
	const maxHits = options.maxHitsPerQuery ?? 6;
	return (queries ?? []).map((q) => ({
		...q,
		hits: findSourceMatches(sources, q.query, { maxHits, contextChars: 140 })
	}));
}

export function summarizeInteraction(interaction: ObservedInteraction) {
	const before = (interaction.before ?? {}) as { rect?: VisualRect; container?: { classes?: string; rect?: VisualRect }; activeTag?: string | null }; 
	const after = (interaction.after ?? {}) as { rect?: VisualRect; container?: { classes?: string; rect?: VisualRect }; activeTag?: string | null };
	const rectChanged = (a?: VisualRect, b?: VisualRect) => Boolean(a && b && (a.x !== b.x || a.y !== b.y || a.width !== b.width || a.height !== b.height));
	return {
		name: interaction.name,
		selector: interaction.selector,
		activeBefore: before.activeTag ?? null,
		activeAfter: after.activeTag ?? null,
		containerClassesBefore: before.container?.classes ?? null,
		containerClassesAfter: after.container?.classes ?? null,
		containerRectBefore: before.container?.rect ?? null,
		containerRectAfter: after.container?.rect ?? null,
		rectChanged: rectChanged(before.rect, after.rect),
		containerRectChanged: rectChanged(before.container?.rect, after.container?.rect)
	};
}
