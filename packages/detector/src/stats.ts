const STOPWORDS = new Set(
	(
		"a an and are as at be been but by for from had has have he her his i if in into is it its " +
		"me my no not of on or our she so that the their them they this to was we were what when where " +
		"which who will with you your"
	).split(" ")
);

export interface TextStats {
	chars: number;
	words: number;
	sentences: number;
	avgWordLen: number;
	sentenceLenVar: number;
	burstiness: number;
	ttr: number;
	stopwordRatio: number;
	punctDensity: number;
	repeatRatio: number;
	entropy: number;
}

export function computeStats(text: string): TextStats {
	const words = text.match(/[\p{L}\p{N}'’-]+/gu) ?? [];
	const sentences = text.split(/[.!?…]+/u).map((s) => s.trim()).filter((s) => s.length > 0);
	const wordCount = words.length;

	const lengths = sentences.map((s) => (s.match(/[\p{L}\p{N}'’-]+/gu) ?? []).length).filter((n) => n > 0);
	const meanLen = lengths.length > 0 ? lengths.reduce((a, b) => a + b, 0) / lengths.length : 0;
	const variance =
		lengths.length > 1
			? lengths.reduce((a, n) => a + (n - meanLen) ** 2, 0) / (lengths.length - 1)
			: 0;
	const burstiness = meanLen > 0 ? Math.sqrt(variance) / meanLen : 0;

	const unique = new Set(words.map((w) => w.toLowerCase()));
	const ttr = wordCount > 0 ? unique.size / wordCount : 0;

	const stopwords = words.filter((w) => STOPWORDS.has(w.toLowerCase())).length;
	const stopwordRatio = wordCount > 0 ? stopwords / wordCount : 0;

	const punct = (text.match(/[.,;:!?"'()\-—…]/gu) ?? []).length;
	const punctDensity = wordCount > 0 ? punct / wordCount : 0;

	const grams = new Map<string, number>();
	for (let i = 0; i <= words.length - 3; i++) {
		const g = words.slice(i, i + 3).join(" ").toLowerCase();
		grams.set(g, (grams.get(g) ?? 0) + 1);
	}
	const repeated = [...grams.values()].filter((n) => n > 1).reduce((a, b) => a + b, 0);
	const repeatRatio = grams.size > 0 ? repeated / grams.size : 0;

	const freq = new Map<string, number>();
	for (const w of words) {
		const lw = w.toLowerCase();
		freq.set(lw, (freq.get(lw) ?? 0) + 1);
	}
	let h = 0;
	for (const n of freq.values()) {
		const p = n / wordCount;
		h -= p * Math.log2(p);
	}
	const entropy = unique.size > 1 ? h / Math.log2(unique.size) : 0;

	const avgWordLen = wordCount > 0 ? words.reduce((a, w) => a + w.length, 0) / wordCount : 0;

	return {
		chars: text.length,
		words: wordCount,
		sentences: sentences.length,
		avgWordLen,
		sentenceLenVar: variance,
		burstiness,
		ttr,
		stopwordRatio,
		punctDensity,
		repeatRatio,
		entropy
	};
}

export function statsHeuristic(s: TextStats): number {
	const z =
		-8 * s.burstiness -
		4 * (s.sentenceLenVar / 100) +
		8 * s.ttr -
		8 * s.repeatRatio -
		4 * s.entropy +
		4;
	const p = 1 / (1 + Math.exp(-z));
	return Math.min(0.95, Math.max(0.05, p));
}
