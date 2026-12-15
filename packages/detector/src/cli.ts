#!/usr/bin/env node
import { readFileSync, existsSync } from "node:fs";
import { detect } from "./fusion.ts";

const [cmd, ...rest] = process.argv.slice(2);

function argValue(flag: string, def = ""): string {
	const i = rest.indexOf(flag);
	return i === -1 ? def : rest[i + 1] ?? def;
}

function hasFlag(flag: string): boolean {
	return rest.includes(flag);
}

async function analyze() {
	const text = hasFlag("--text")
		? argValue("--text")
		: hasFlag("--file")
			? readFileSync(argValue("--file"), "utf8")
			: null;
	if (!text) {
		console.error("usage: detector analyze --text '<text>' | --file <path> [--no-judge]");
		process.exit(1);
	}
	const verdict = await detect(text, { judge: !hasFlag("--no-judge") });
	console.log(JSON.stringify(verdict, null, 2));
}

async function bench() {
	const file = argValue("--eval");
	if (!file || !existsSync(file)) {
		console.error("usage: detector bench --eval <path.jsonl> [--judge]");
		process.exit(1);
	}
	const samples = readFileSync(file, "utf8")
		.split("\n")
		.filter(Boolean)
		.map((l) => JSON.parse(l));
	const withJudge = hasFlag("--judge");

	const results = [];
	for (const s of samples) {
		const v = await detect(s.text, { judge: withJudge });
		results.push({ label: s.label, source: s.source, aiScore: v.aiScore, confidence: v.confidence, modelGuess: v.modelGuess });
	}

	const classes = new Map<string, number[]>();
	for (const r of results) {
		if (r.aiScore === null) continue;
		const arr = classes.get(r.label) ?? [];
		arr.push(r.aiScore);
		classes.set(r.label, arr);
	}

	const perClass: Record<string, { n: number; mean: number }> = {};
	for (const [label, scores] of classes) {
		perClass[label] = { n: scores.length, mean: scores.reduce((a, b) => a + b, 0) / scores.length };
	}

	const correctAt = (t: number) => {
		let right = 0;
		let total = 0;
		for (const r of results) {
			if (r.aiScore === null) continue;
			total++;
			const predicted = r.aiScore >= t ? "ai" : "human";
			if (predicted === r.label) right++;
		}
		return { right, total, accuracy: total > 0 ? right / total : 0 };
	};

	let best = { t: 0.5, ...correctAt(0.5) };
	for (let t = 0; t <= 100; t++) {
		const c = correctAt(t / 100);
		if (c.accuracy > best.accuracy) best = { t: t / 100, ...c };
	}

	console.log(
		JSON.stringify(
			{
				detector: "identify-v0.1",
				mode: withJudge ? "stats+judge" : "stats-only",
				samples: results.length,
				perClass,
				accuracyAt50: correctAt(0.5),
				bestThreshold: best
			},
			null,
			2
		)
	);
}

if (cmd === "analyze") await analyze();
else if (cmd === "bench") await bench();
else {
	console.error("usage: detector analyze|bench ...");
	process.exit(1);
}
