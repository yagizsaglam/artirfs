import { describe, it, expect } from "vitest";
import { fuse } from "./fusion.ts";

const judge = (score: number, family = "gpt-like") => ({
	score,
	family,
	reason: "test",
	model: "test-model"
});

describe("fuse", () => {
	it("blends judge and stats 55/45", () => {
		const r = fuse(0.4, judge(0.8));
		expect(r.aiScore).toBeCloseTo(0.55 * 0.8 + 0.45 * 0.4, 5);
		expect(r.confidence).toBeGreaterThan(0.2);
		expect(r.confidence).toBeLessThanOrEqual(0.95);
	});

	it("gives higher confidence when signals agree", () => {
		const agree = fuse(0.8, judge(0.85));
		const disagree = fuse(0.15, judge(0.9));
		expect(agree.confidence).toBeGreaterThan(disagree.confidence);
	});

	it("guesses a model family only when the judge is confident", () => {
		expect(fuse(0.5, judge(0.9, "claude-like")).modelGuess).toBe("claude-like");
		expect(fuse(0.5, judge(0.4, "gpt-like")).modelGuess).toBeNull();
	});

	it("falls back to stats-only with low confidence", () => {
		const r = fuse(0.72, null);
		expect(r.aiScore).toBeCloseTo(0.72, 5);
		expect(r.confidence).toBe(0.3);
		expect(r.modelGuess).toBeNull();
	});
});
