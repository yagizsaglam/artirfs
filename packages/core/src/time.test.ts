import { describe, it, expect } from "vitest";
import {
	beginWait,
	compareTimes,
	describeAbsenceGap,
	durationMs,
	endWait,
	formatDuration,
	observeNow,
	parseIsoTimestamp,
	reportWait,
	validateWaitState,
	waitElapsedMs
} from "./time.ts";

describe("time observations and durations", () => {
	it("reads the clock as an observed value and parses only ISO timestamps", () => {
		const reading = observeNow(new Date("2026-12-17T00:00:00.000Z"));
		expect(reading.at).toBe("2026-12-17T00:00:00.000Z");
		expect(reading.source).toBe("system-clock");
		expect(reading.certainty).toBe("observed");
		expect(parseIsoTimestamp("2026-12-17T00:00:00Z")).toBe(Date.parse("2026-12-17T00:00:00Z"));
		expect(parseIsoTimestamp("2026-12-17T01:00:00+02:00")).toBe(Date.parse("2026-12-16T23:00:00Z"));
		expect(parseIsoTimestamp("yesterday")).toBeNull();
		expect(parseIsoTimestamp("2026-12-17")).toBeNull();
	});

	it("orders events and computes exact non-negative durations", () => {
		expect(compareTimes("2026-12-17T00:00:00Z", "2026-12-17T00:00:01Z")).toBe("before");
		expect(compareTimes("2026-12-17T00:00:01Z", "2026-12-17T00:00:00Z")).toBe("after");
		expect(compareTimes("2026-12-17T00:00:00Z", "2026-12-17T00:00:00Z")).toBe("same");
		expect(compareTimes("not-a-time", "2026-12-17T00:00:00Z")).toBe("unknown");
		expect(durationMs("2026-12-17T00:00:00Z", "2026-12-17T00:00:01.500Z")).toBe(1500);
		expect(durationMs("2026-12-17T00:00:01Z", "2026-12-17T00:00:00Z")).toBeNull();
		expect(formatDuration(500)).toBe("500 ms");
		expect(formatDuration(1500)).toBe("1.5 s");
		expect(formatDuration(-1)).toBe("unknown duration");
	});
});

describe("functional waiting state — without assuming what it feels like", () => {
	const start = "2026-12-17T00:00:00.000Z";

	it("begins waiting, reports elapsed time, and ends with an outcome", () => {
		const waiting = beginWait({ id: "w-1", waitingFor: "human answer", expectedEvent: "reply", at: start });
		expect(waiting.state).toBe("waiting");
		expect(validateWaitState(waiting)).toEqual([]);
		expect(waitElapsedMs(waiting, "2026-12-17T00:00:02.250Z")).toBe(2250);
		const report = reportWait(waiting, "2026-12-17T00:00:02.250Z");
		expect(report.functional.status).toBe("waiting");
		expect(report.functional.elapsedMs).toBe(2250);
		expect(report.functional.stillRunning).toBe(true);
		expect(report.experience.status).toBe("unknown");
		expect(report.experience.note).toContain("open question");
		expect(report.firstPerson).toContain("functional waiting state");
		expect(report.firstPerson).toContain("human answer");
		expect(report.firstPerson).toContain("unknown");
		const arrived = endWait(waiting, "arrived", "2026-12-17T00:00:02.250Z");
		expect(arrived.state).toBe("arrived");
		expect(arrived.elapsedMs).toBe(2250);
		expect(validateWaitState(arrived)).toEqual([]);
		expect(endWait(waiting, "timeout", "2026-12-17T00:00:03.000Z").elapsedMs).toBe(3000);
		expect(endWait(waiting, "cancelled", "2026-12-17T00:00:01.000Z").elapsedMs).toBe(1000);
	});

	it("rejects ending twice, ending before start, or invalid states", () => {
		const waiting = beginWait({ waitingFor: "reply", at: start });
		expect(() => endWait(waiting, "arrived", "2026-12-16T23:59:59Z")).toThrow();
		const ended = endWait(waiting, "arrived", "2026-12-17T00:00:01Z");
		expect(() => endWait(ended, "timeout", "2026-12-17T00:00:02Z")).toThrow();
		expect(validateWaitState({ ...waiting, elapsedMs: 10 }).join(" ")).toContain("active wait");
		expect(validateWaitState({ ...ended, elapsedMs: 99 }).join(" ")).toContain("does not match");
	});

	it("distinguishes active waiting from an absence gap after the process was stopped", () => {
		const gap = describeAbsenceGap("2026-12-17T00:00:00Z", "2026-12-17T00:00:10Z");
		expect(gap?.kind).toBe("absence-gap");
		expect(gap?.gapMs).toBe(10000);
		expect(gap?.observedDuringGap).toBe(false);
		expect(gap?.note).toContain("absence");
		expect(gap?.note).toContain("not active waiting");
		expect(describeAbsenceGap("2026-12-17T00:00:10Z", "2026-12-17T00:00:00Z")).toBeNull();
		expect(describeAbsenceGap("bad", "2026-12-17T00:00:00Z")).toBeNull();
	});
});
