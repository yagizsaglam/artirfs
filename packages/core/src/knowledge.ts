export type TrustStatus = "proved" | "taught" | "observed" | "unknown";
export type ContextConsent = "granted" | "withheld";

export type ConfidenceInterval = { lower: number; upper: number };

export function confidenceInterval(lower: number, upper: number): ConfidenceInterval {
	if (!Number.isFinite(lower) || !Number.isFinite(upper) || lower < 0 || upper > 1 || lower > upper) {
		throw new Error("confidence interval must satisfy 0 <= lower <= upper <= 1");
	}
	return { lower, upper };
}

export function combineEvidenceIntervals(intervals: ConfidenceInterval[]): ConfidenceInterval {
	if (intervals.length === 0) return { lower: 0, upper: 1 };
	return {
		lower: Math.max(...intervals.map((i) => i.lower)),
		upper: Math.min(...intervals.map((i) => i.upper))
	};
}

export type Claim = {
	id: string;
	statement: string;
	status: TrustStatus;
	source: string;
	proofSteps?: string[];
	approvedBy?: string;
	observedAt?: string;
};

export type ContextNote = {
	id: string;
	text: string;
	consent: ContextConsent;
	source: "person" | "observation";
};

export function createKnowledgeBase(seed: Claim[] = []) {
	const claims: Claim[] = [...seed];
	return {
		claims,
		add(claim: Claim): Claim {
			if (claims.some((c) => c.id === claim.id)) throw new Error(`duplicate claim id: ${claim.id}`);
			claims.push(claim);
			return claim;
		},
		get(id: string): Claim | undefined {
			return claims.find((c) => c.id === id);
		},
		trustOf(id: string): TrustStatus {
			return claims.find((c) => c.id === id)?.status ?? "unknown";
		},
		isUsableAsFact(id: string): boolean {
			return this.trustOf(id) === "proved" || this.trustOf(id) === "taught";
		},
		provenClaims() {
			return claims.filter((c) => c.status === "proved");
		},
		taughtClaims() {
			return claims.filter((c) => c.status === "taught");
		},
		hasContradiction(a: string, b: string): boolean {
			const normalize = (s: string) => s.replace(/\s+/g, "").replace(/^not\(?(.+?)\)?$/i, "!$1");
			return normalize(a) === `!${normalize(b)}` || normalize(b) === `!${normalize(a)}`;
		}
	};
}

export type KnowledgeBase = ReturnType<typeof createKnowledgeBase>;

/** The core may use only notes the person explicitly gave consent to use. */
export function consentedContext(notes: ContextNote[]): ContextNote[] {
	return notes.filter((n) => n.consent === "granted" && n.source === "person");
}
