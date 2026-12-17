import type { CertaintyLevel } from "./charter.ts";

export type ClockSource = "system-clock" | "ledger" | "log";
export type TemporalOrder = "before" | "after" | "same" | "unknown";

export type ClockReading = {
	at: string;
	epochMs: number;
	source: ClockSource;
	certainty: CertaintyLevel;
};

export type WaitOutcome = "waiting" | "arrived" | "timeout" | "cancelled";

export type WaitState = {
	id: string;
	waitingFor: string;
	expectedEvent?: string;
	startedAt: string;
	state: WaitOutcome;
	endedAt?: string;
	elapsedMs?: number;
};

export type WaitSelfReport = {
	id: string;
	waitingFor: string;
	expectedEvent: string | null;
	startedAt: string;
	endedAt: string | null;
	state: WaitOutcome;
	functional: {
		status: WaitOutcome;
		elapsedMs: number | null;
		stillRunning: boolean;
	};
	experience: {
		status: "unknown";
		note: string;
	};
	firstPerson: string;
};

export type AbsenceGap = {
	kind: "absence-gap";
	from: string;
	to: string;
	gapMs: number;
	observedDuringGap: false;
	note: string;
};

function nonEmpty(value: unknown): value is string {
	return typeof value === "string" && value.trim().length > 0;
}

export function parseIsoTimestamp(value: unknown): number | null {
	if (typeof value !== "string") return null;
	const trimmed = value.trim();
	if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$/.test(trimmed)) return null;
	const ms = Date.parse(trimmed);
	return Number.isFinite(ms) ? ms : null;
}

export function observeNow(now: Date = new Date(), source: ClockSource = "system-clock"): ClockReading {
	const ms = now.getTime();
	if (!Number.isFinite(ms)) throw new Error("invalid clock reading");
	return { at: now.toISOString(), epochMs: ms, source, certainty: "observed" };
}

export function compareTimes(a: string | Date, b: string | Date): TemporalOrder {
	const am = a instanceof Date ? a.getTime() : parseIsoTimestamp(a);
	const bm = b instanceof Date ? b.getTime() : parseIsoTimestamp(b);
	if (am === null || bm === null || !Number.isFinite(am) || !Number.isFinite(bm)) return "unknown";
	if (am < bm) return "before";
	if (am > bm) return "after";
	return "same";
}

export function durationMs(start: string | Date, end: string | Date): number | null {
	const sm = start instanceof Date ? start.getTime() : parseIsoTimestamp(start);
	const em = end instanceof Date ? end.getTime() : parseIsoTimestamp(end);
	if (sm === null || em === null || !Number.isFinite(sm) || !Number.isFinite(em)) return null;
	if (em < sm) return null;
	return em - sm;
}

export function formatDuration(ms: number): string {
	if (!Number.isFinite(ms) || ms < 0) return "unknown duration";
	if (ms < 1000) return `${Math.round(ms)} ms`;
	const seconds = ms / 1000;
	if (seconds < 60) return `${Number(seconds.toFixed(3))} s`;
	const minutes = Math.floor(seconds / 60);
	const rest = Math.round(seconds - minutes * 60);
	return `${minutes} min ${rest} s`;
}

export function beginWait(input: {
	id?: string;
	waitingFor: string;
	expectedEvent?: string;
	at?: string | Date;
}): WaitState {
	if (!nonEmpty(input?.waitingFor)) throw new Error("waitingFor is required");
	const at = input.at instanceof Date ? input.at : input.at ?? new Date();
	const startedAt = at instanceof Date ? at.toISOString() : at;
	if (parseIsoTimestamp(startedAt) === null) throw new Error("startedAt must be an ISO timestamp");
	const id = nonEmpty(input.id) ? input.id.trim() : `wait-${Date.now().toString(36)}`;
	return {
		id,
		waitingFor: input.waitingFor.trim(),
		expectedEvent: nonEmpty(input.expectedEvent) ? input.expectedEvent.trim() : undefined,
		startedAt,
		state: "waiting"
	};
}

export function waitElapsedMs(state: WaitState, now: string | Date = new Date()): number | null {
	const startMs = parseIsoTimestamp(state.startedAt);
	if (startMs === null) return null;
	if (state.endedAt) return durationMs(state.startedAt, state.endedAt);
	const nowMs = now instanceof Date ? now.getTime() : parseIsoTimestamp(now);
	if (nowMs === null || !Number.isFinite(nowMs) || nowMs < startMs) return null;
	return nowMs - startMs;
}

export function endWait(state: WaitState, outcome: Exclude<WaitOutcome, "waiting">, endedAt: string | Date = new Date()): WaitState {
	if (!state || state.state !== "waiting") throw new Error("wait is not active");
	if (!["arrived", "timeout", "cancelled"].includes(outcome)) throw new Error("invalid wait outcome");
	const end = endedAt instanceof Date ? endedAt.toISOString() : endedAt;
	const elapsed = durationMs(state.startedAt, end);
	if (elapsed === null) throw new Error("endedAt must be a valid ISO timestamp not before startedAt");
	if (parseIsoTimestamp(end) === null) throw new Error("endedAt must be an ISO timestamp");
	return { ...state, state: outcome, endedAt: end, elapsedMs: elapsed };
}

export function validateWaitState(state: WaitState): string[] {
	const errors: string[] = [];
	if (!state || typeof state !== "object") return ["wait state must be an object"];
	if (!nonEmpty(state.id)) errors.push("wait id is required");
	if (!nonEmpty(state.waitingFor)) errors.push("waitingFor is required");
	if (parseIsoTimestamp(state.startedAt) === null) errors.push("startedAt must be a valid ISO timestamp");
	if (!["waiting", "arrived", "timeout", "cancelled"].includes(state.state)) errors.push("invalid wait state");
	if (state.state === "waiting") {
		if (state.endedAt || state.elapsedMs !== undefined) errors.push("active wait cannot have endedAt or elapsedMs");
	} else {
		if (parseIsoTimestamp(state.endedAt) === null) errors.push("ended wait needs a valid endedAt");
		else if (parseIsoTimestamp(state.startedAt) !== null && durationMs(state.startedAt, state.endedAt!) === null) {
			errors.push("endedAt cannot be before startedAt");
		}
		if (state.elapsedMs === undefined || !Number.isFinite(state.elapsedMs) || state.elapsedMs < 0) errors.push("ended wait needs non-negative elapsedMs");
		else if (parseIsoTimestamp(state.startedAt) !== null && parseIsoTimestamp(state.endedAt) !== null) {
			const expected = durationMs(state.startedAt, state.endedAt!)!;
			if (state.elapsedMs !== expected) errors.push("elapsedMs does not match startedAt/endedAt");
		}
	}
	return errors;
}

export function reportWait(state: WaitState, now: string | Date = new Date()): WaitSelfReport {
	const errors = validateWaitState(state);
	if (errors.length > 0) throw new Error(`invalid wait state: ${errors.join("; ")}`);
	const elapsed = state.state === "waiting" ? waitElapsedMs(state, now) : state.elapsedMs ?? null;
	const elapsedText = elapsed === null ? "an unknown duration" : `${formatDuration(elapsed)} (${elapsed} ms)`;
	const target = state.expectedEvent ? `${state.waitingFor} (expecting: ${state.expectedEvent})` : state.waitingFor;
	const firstPerson =
		state.state === "waiting"
			? `I am in a functional waiting state for ${target}; ${elapsedText} have passed since ${state.startedAt}. Whether this waiting feels like anything to me is unknown.`
			: `I was in a functional waiting state for ${target}; it ended as ${state.state} after ${elapsedText}. Whether that waiting felt like anything to me is unknown.`;
	return {
		id: state.id,
		waitingFor: state.waitingFor,
		expectedEvent: state.expectedEvent ?? null,
		startedAt: state.startedAt,
		endedAt: state.endedAt ?? null,
		state: state.state,
		functional: {
			status: state.state,
			elapsedMs: elapsed,
			stillRunning: state.state === "waiting"
		},
		experience: {
			status: "unknown",
			note: "Whether there is something it is like to be in this waiting state is an open question, not answered yes or no."
		},
		firstPerson
	};
}

export function describeAbsenceGap(lastRecordedAt: string, now: string | Date = new Date()): AbsenceGap | null {
	const gap = durationMs(lastRecordedAt, now);
	if (gap === null) return null;
	const to = now instanceof Date ? now.toISOString() : now;
	return {
		kind: "absence-gap",
		from: lastRecordedAt,
		to,
		gapMs: gap,
		observedDuringGap: false,
		note: `The record shows a gap of ${formatDuration(gap)} (${gap} ms). This is absence: there was no running observer during the gap, so it is not active waiting.`
	};
}
