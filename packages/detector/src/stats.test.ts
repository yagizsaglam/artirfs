import { describe, it, expect } from "vitest";
import { computeStats, statsHeuristic } from "./stats.ts";

describe("computeStats", () => {
	it("counts words, sentences and burstiness", () => {
		const s = computeStats("Hello world. Hello world again! Hello world again, again?");
		expect(s.words).toBe(9);
		expect(s.sentences).toBe(3);
		expect(s.burstiness).toBeCloseTo(1 / 3, 5);
		expect(s.ttr).toBeCloseTo(1 / 3, 5);
		expect(s.entropy).toBeCloseTo(1, 5);
	});

	it("detects high repetition through repeatRatio", () => {
		const repeated = computeStats("the cat sat the cat sat the cat sat");
		const varied = computeStats("the cat sat quietly on the windowsill while rain fell outside");
		expect(repeated.repeatRatio).toBeGreaterThan(varied.repeatRatio);
	});

	it("handles empty text without crashing", () => {
		const s = computeStats("");
		expect(s.words).toBe(0);
		expect(s.burstiness).toBe(0);
		expect(s.ttr).toBe(0);
		expect(statsHeuristic(s)).toBeGreaterThanOrEqual(0.05);
		expect(statsHeuristic(s)).toBeLessThanOrEqual(0.95);
	});

	it("returns bounded heuristic scores", () => {
		for (const t of [
			"One short sentence.",
			"lorem ipsum ".repeat(50),
			"A longer text with several sentences. Some of them are quite elaborate and structured. Others are brief. Variety matters here!"
		]) {
			const p = statsHeuristic(computeStats(t));
			expect(p).toBeGreaterThanOrEqual(0.05);
			expect(p).toBeLessThanOrEqual(0.95);
		}
	});

	it("is deterministic", () => {
		const t = "The quick brown fox jumps over the lazy dog. It jumps again and again and again.";
		expect(computeStats(t)).toEqual(computeStats(t));
	});
});
