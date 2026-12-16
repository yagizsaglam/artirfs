const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "TEXTAREA", "INPUT", "SELECT", "OPTION", "CODE", "PRE", "SVG", "CANVAS"]);

function isSkipped(node: Node): boolean {
	const parent = node.parentElement;
	if (!parent) return true;
	if (SKIP_TAGS.has(parent.tagName)) return true;
	return Boolean(parent.closest("script, style, textarea, input, select, option, code, pre, svg, canvas"));
}

export function installCopyOverrides(getMap: () => Record<string, string>): () => void {
	const originals = new WeakMap<Text, string>();
	const active = new Set<Text>();

	function replaceNode(node: Text) {
		if (isSkipped(node)) return;
		const current = node.nodeValue ?? "";
		let original = originals.get(node);
		if (original === undefined) {
			original = current;
			originals.set(node, original);
		}
		const map = getMap();
		const next = map[original] ?? map[current];
		if (next !== undefined) {
			active.add(node);
			if (current !== next) node.nodeValue = next;
		} else if (active.has(node) && current !== original) {
			node.nodeValue = original;
			active.delete(node);
		}
	}

	function walk(root: Node) {
		if (root.nodeType === Node.TEXT_NODE) {
			replaceNode(root as Text);
			return;
		}
		if (root.nodeType !== Node.ELEMENT_NODE && root.nodeType !== Node.DOCUMENT_FRAGMENT_NODE) return;
		if (root.nodeType === Node.ELEMENT_NODE && isSkipped(root)) return;
		const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
		let node = walker.nextNode();
		while (node) {
			replaceNode(node as Text);
			node = walker.nextNode();
		}
	}

	const observer = new MutationObserver((mutations) => {
		for (const mutation of mutations) {
			if (mutation.type === "characterData") replaceNode(mutation.target as Text);
			else for (const added of mutation.addedNodes) walk(added);
		}
	});
	walk(document.body);
	observer.observe(document.body, { childList: true, subtree: true, characterData: true });

	return () => {
		observer.disconnect();
		const map = new Map<string, string>();
		void map;
		for (const node of active) {
			const original = originals.get(node);
			if (original !== undefined && node.nodeValue !== original) node.nodeValue = original;
		}
		active.clear();
	};
}
