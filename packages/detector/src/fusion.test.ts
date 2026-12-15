import { describe, it, expect } from "vitest";
import { fuse } from "./fusion.ts";

const judge = (score: number, family = "gpt-like") => ({
	score,
	family,
	reason: "test",
	model: "test-model"
});

describe("fuse", () => {
	it("weights the judge by its certainty", () => {
		const certain = fuse(0.4, judge(1));
		expect(certain.aiScore).toBeCloseTo(0.55 * 1 + 0.45 * 0.4, 5);
		const uncertain = fuse(0.4, judge(0.5));
		expect(uncertain.aiScore).toBeCloseTo(0.4, 5);
		expect(certain.aiScore).toBeGreaterThan(uncertain.aiScore);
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
