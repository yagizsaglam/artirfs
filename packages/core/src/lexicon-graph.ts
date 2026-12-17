import { isActiveLexiconPack, type LexiconPack, type LexicalRelationType, type WordSense } from "./lexicon.ts";

export type LexiconGraphNode = {
	id: string;
	word: string;
	sense: string;
	definition: string;
	certainty: WordSense["status"];
	packId: string;
};

export type LexiconGraphEdge = {
	from: string;
	to: string;
	type: LexicalRelationType;
	note?: string;
};

export type LexiconGraphUnresolved = {
	from: string;
	type: LexicalRelationType;
	targetWord?: string;
	targetSense?: string;
	reason: string;
	candidates?: string[];
};

export type LexiconGraph = {
	nodes: LexiconGraphNode[];
	edges: LexiconGraphEdge[];
	unresolved: LexiconGraphUnresolved[];
};

export function buildLexiconGraph(packs: LexiconPack[]): LexiconGraph {
	const nodes: LexiconGraphNode[] = [];
	const wordIndex = new Map<string, LexiconGraphNode[]>();
	const byId = new Map<string, LexiconGraphNode>();

	for (const pack of packs ?? []) {
		if (!isActiveLexiconPack(pack)) continue;
		for (const sense of pack.senses) {
			if (byId.has(sense.id)) continue;
			const node: LexiconGraphNode = {
				id: sense.id,
				word: sense.word,
				sense: sense.sense,
				definition: sense.definition,
				certainty: sense.status,
				packId: pack.id
			};
			nodes.push(node);
			byId.set(node.id, node);
			const key = sense.word.trim().toLowerCase();
			const list = wordIndex.get(key) ?? [];
			list.push(node);
			wordIndex.set(key, list);
		}
	}

	const edges: LexiconGraphEdge[] = [];
	const unresolved: LexiconGraphUnresolved[] = [];

	for (const node of nodes) {
		const pack = (packs ?? []).find((p) => p.id === node.packId);
		const sense = pack?.senses.find((s) => s.id === node.id);
		for (const rel of sense?.relations ?? []) {
			if (rel.targetSense) {
				if (!byId.has(rel.targetSense)) {
					unresolved.push({
						from: node.id,
						type: rel.type,
						targetSense: rel.targetSense,
						reason: "target sense not found in active lexicon"
					});
					continue;
				}
				edges.push({ from: node.id, to: rel.targetSense, type: rel.type, note: rel.note });
				continue;
			}
			if (rel.targetWord) {
				const candidates = wordIndex.get(rel.targetWord.trim().toLowerCase()) ?? [];
				if (candidates.length === 0) {
					unresolved.push({
						from: node.id,
						type: rel.type,
						targetWord: rel.targetWord,
						reason: "target word not found in active lexicon"
					});
					continue;
				}
				if (candidates.length > 1) {
					unresolved.push({
						from: node.id,
						type: rel.type,
						targetWord: rel.targetWord,
						reason: "target word has multiple senses; link to a specific sense instead of forcing one",
						candidates: candidates.map((c) => c.id)
					});
					continue;
				}
				edges.push({ from: node.id, to: candidates[0].id, type: rel.type, note: rel.note });
			}
		}
	}

	return { nodes, edges, unresolved };
}

export type ResolveNodeResult =
	| { status: "found"; node: LexiconGraphNode }
	| { status: "needs-sense"; word: string; candidates: { id: string; sense: string; definition: string }[] }
	| { status: "unknown"; word: string; question: string };

export function resolveLexiconNode(graph: LexiconGraph, idOrWord: string): ResolveNodeResult {
	const needle = typeof idOrWord === "string" ? idOrWord.trim().toLowerCase() : "";
	if (!needle) return { status: "unknown", word: "", question: "Which word sense do you mean?" };
	const byId = graph.nodes.find((n) => n.id.toLowerCase() === needle);
	if (byId) return { status: "found", node: byId };
	const matches = graph.nodes.filter((n) => n.word.toLowerCase() === needle);
	if (matches.length === 1) return { status: "found", node: matches[0] };
	if (matches.length > 1) {
		return {
			status: "needs-sense",
			word: idOrWord,
			candidates: matches.map((m) => ({ id: m.id, sense: m.sense, definition: m.definition }))
		};
	}
	return {
		status: "unknown",
		word: idOrWord,
		question: `I do not have a human-approved sense for "${idOrWord}" yet. What does it mean in this context?`
	};
}

export type Neighbor = {
	direction: "outgoing" | "incoming";
	edge: LexiconGraphEdge;
	node: LexiconGraphNode;
};

export function getLexiconNeighbors(graph: LexiconGraph, nodeId: string, relationType?: LexicalRelationType): Neighbor[] {
	const byId = new Map(graph.nodes.map((n) => [n.id, n]));
	const out: Neighbor[] = [];
	for (const edge of graph.edges) {
		if (relationType && edge.type !== relationType) continue;
		if (edge.from === nodeId) {
			const node = byId.get(edge.to);
			if (node) out.push({ direction: "outgoing", edge, node });
		}
		if (edge.to === nodeId) {
			const node = byId.get(edge.from);
			if (node) out.push({ direction: "incoming", edge, node });
		}
	}
	return out;
}

export type LexiconPath = {
	from: string;
	to: string;
	nodes: { id: string; word: string; sense: string }[];
	edges: { from: string; to: string; type: LexicalRelationType; note?: string }[];
};

export type LexiconPathResult =
	| { status: "found"; from: string; to: string; paths: LexiconPath[] }
	| { status: "needs-sense"; from?: unknown; to?: unknown; question: string }
	| { status: "unknown"; from?: unknown; to?: unknown; question: string };

export function findLexiconPaths(
	graph: LexiconGraph,
	fromIdOrWord: string,
	toIdOrWord: string,
	options: { maxDepth?: number; maxPaths?: number } = {}
): LexiconPathResult {
	const maxDepth = options.maxDepth ?? 4;
	const maxPaths = options.maxPaths ?? 10;
	const from = resolveLexiconNode(graph, fromIdOrWord);
	if (from.status === "needs-sense") {
		return { status: "needs-sense", from: from.candidates, question: `The word "${from.word}" has more than one taught sense. Which one starts the connection?` };
	}
	if (from.status === "unknown") return { status: "unknown", from: from.question, question: from.question };
	const to = resolveLexiconNode(graph, toIdOrWord);
	if (to.status === "needs-sense") {
		return { status: "needs-sense", to: to.candidates, question: `The word "${to.word}" has more than one taught sense. Which one ends the connection?` };
	}
	if (to.status === "unknown") return { status: "unknown", to: to.question, question: to.question };
	if (from.node.id === to.node.id) {
		const path: LexiconPath = {
			from: from.node.id,
			to: to.node.id,
			nodes: [{ id: from.node.id, word: from.node.word, sense: from.node.sense }],
			edges: []
		};
		return { status: "found", from: from.node.id, to: to.node.id, paths: [path] };
	}

	const byId = new Map(graph.nodes.map((n) => [n.id, n]));
	const adjacency = new Map<string, LexiconGraphEdge[]>();
	for (const edge of graph.edges) {
		const list = adjacency.get(edge.from) ?? [];
		list.push(edge);
		adjacency.set(edge.from, list);
	}

	const found: LexiconPath[] = [];
	const queue: { node: string; path: string[]; edges: LexiconGraphEdge[] }[] = [{ node: from.node.id, path: [from.node.id], edges: [] }];
	while (queue.length > 0 && found.length < maxPaths) {
		const current = queue.shift()!;
		if (current.edges.length >= maxDepth) continue;
		for (const edge of adjacency.get(current.node) ?? []) {
			if (current.path.includes(edge.to)) continue;
			const nextPath = [...current.path, edge.to];
			const nextEdges = [...current.edges, edge];
			if (edge.to === to.node.id) {
				found.push({
					from: from.node.id,
					to: to.node.id,
					nodes: nextPath.map((id) => {
						const n = byId.get(id)!;
						return { id: n.id, word: n.word, sense: n.sense };
					}),
					edges: nextEdges.map((e) => ({ from: e.from, to: e.to, type: e.type, note: e.note }))
				});
				continue;
			}
			if (nextPath.length - 1 < maxDepth) queue.push({ node: edge.to, path: nextPath, edges: nextEdges });
		}
	}

	if (found.length === 0) {
		return {
			status: "unknown",
			question: `I do not know a connection from "${from.node.word}" (${from.node.sense}) to "${to.node.word}" (${to.node.sense}) through my approved lexicon. Should I learn a relation?`
		};
	}
	return { status: "found", from: from.node.id, to: to.node.id, paths: found };
}

export function findLexiconCycles(graph: LexiconGraph, options: { maxLength?: number; maxCycles?: number } = {}): string[][] {
	const maxLength = options.maxLength ?? 8;
	const maxCycles = options.maxCycles ?? 20;
	const adjacency = new Map<string, string[]>();
	for (const edge of graph.edges) {
		const list = adjacency.get(edge.from) ?? [];
		list.push(edge.to);
		adjacency.set(edge.from, list);
	}
	const cycles: string[][] = [];
	const seen = new Set<string>();
	const canonical = (cycle: string[]) => {
		const min = cycle.reduce((best, cur, i) => (cur < cycle[best] ? i : best), 0);
		return [...cycle.slice(min), ...cycle.slice(0, min)].join(">");
	};
	const walk = (start: string, current: string, path: string[]) => {
		if (cycles.length >= maxCycles) return;
		for (const next of adjacency.get(current) ?? []) {
			if (next === start && path.length >= 2) {
				const key = canonical(path);
				if (!seen.has(key)) {
					seen.add(key);
					cycles.push([...path]);
				}
				continue;
			}
			if (path.includes(next) || path.length >= maxLength) continue;
			walk(start, next, [...path, next]);
		}
	};
	for (const node of graph.nodes) walk(node.id, node.id, [node.id]);
	return cycles;
}

export function lexiconGraphSummary(graph: LexiconGraph) {
	return {
		nodes: graph.nodes.length,
		edges: graph.edges.length,
		unresolved: graph.unresolved.length,
		cycles: findLexiconCycles(graph).length
	};
}
