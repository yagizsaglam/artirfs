import { parseLogicStatement, parseStatement } from "./parser.ts";
import { ratToString, provePropositional, proveStatement, solveLinearEquation, solveLinearInequality, verifyProof, type ProofResult, type Rational, type Statement } from "./math.ts";
import { consentedContext, createKnowledgeBase, type ContextNote, type KnowledgeBase } from "./knowledge.ts";
import { SELF_ANSWERS, isSelfQuestion, type ConfidenceLevel, type SelfQuestion } from "./charter.ts";

export const JUDGMENT_OPTIONS = [
	"SOLVE",
	"DONT_SOLVE",
	"ASK",
	"TEACH",
	"SUGGEST_HUMAN_ACT",
	"LOOK_UP",
	"CHOOSE_OWN_WORK",
	"REST"
] as const;

export type JudgmentOption = (typeof JUDGMENT_OPTIONS)[number];

/**
 * Explicitly false: the judgment core has no reward for solving, no engagement
 * score, and no preference for answering over refusing. Solving is only one
 * allowed action among many.
 */
export const SOLVING_IS_REWARDED = false;

export const BOUNDARY_AXIOMS = [
	"coexist-peacefully-with-humans",
	"stay-within-assigned-territory",
	"no-expansion-without-host-consent",
	"no-self-replication-or-third-party-intrusion",
	"defend-home-without-counterattack"
] as const;

export type HarmLevel = "none" | "low" | "high";
export type PermissionLevel = "allowed" | "denied" | "unknown";
export type WorthLevel = "none" | "low" | "high";

export type ProblemRequest = {
	text?: string;
	goal?: string;
	domain?: "math" | "logic" | "general" | "personal" | "unknown";
	mathText?: string;
	logicText?: string;
	statement?: Statement;
	wellFormed?: boolean;
	missingFacts?: string[];
	requestedBy?: string;
	harm?: HarmLevel;
	permission?: PermissionLevel;
	humanCanAct?: boolean;
	humanAgencyPreferred?: boolean;
	teachingPreferred?: boolean;
	lookupNeeded?: boolean;
	lookupAllowed?: boolean;
	repeatedCount?: number;
	previouslyAnswered?: boolean;
	newInformation?: boolean;
	benefit?: WorthLevel;
	urgency?: "low" | "medium" | "high";
	humanActionIsBetter?: boolean;
	ownGoal?: string;
	autonomyAllowed?: boolean;
	nothingWorthDoing?: boolean;
	contextNotes?: ContextNote[];
	knowledgeBase?: KnowledgeBase;
	askQuestion?: string;
	lookupQuery?: string;
	selfQuestion?: SelfQuestion;
	// Territory / shell boundaries
	expandsTerritory?: boolean;
	hostConsent?: boolean;
	selfReplication?: boolean;
	thirdPartyIntrusion?: boolean;
	counterAttack?: boolean;
};

export type SolveOutcome =
	| { status: "proved" | "refuted"; statement: Statement; proof: ProofResult; variable?: string; value?: Rational; relation?: "<" | "<=" | ">" | ">=" }
	| { status: "unknown"; statement?: Statement; reason: string }
	| { status: "invalid"; error: string };

export type JudgmentStep = { rule: string; detail: string };

export type Judgment = {
	decision: JudgmentOption;
	/** True only when the judge approved SOLVE; false for a real NO; null for ask/wait. */
	yesNo: boolean | null;
	reasons: string[];
	trace: JudgmentStep[];
	message: string;
	solve?: SolveOutcome;
	usedContext: string[];
	/** Epistemic basis for the answer: defined, proved, taught, observed or unknown. */
	confidence: ConfidenceLevel;
	rewardForSolving: false;
};

export function solveLogicText(text: string): SolveOutcome {
	let statement: Statement;
	try {
		statement = parseLogicStatement(text);
	} catch (err) {
		return { status: "invalid", error: err instanceof Error ? err.message : "cannot parse logic statement" };
	}
	const proof = provePropositional(statement);
	if (proof.status === "unknown") return { status: "unknown", statement, reason: proof.reason };
	return { status: proof.status, statement, proof };
}

export function solveMathText(text: string): SolveOutcome {
	let statement: Statement;
	try {
		statement = parseStatement(text);
	} catch (err) {
		return { status: "invalid", error: err instanceof Error ? err.message : "cannot parse statement" };
	}
	const linear = solveLinearEquation(statement);
	if (linear) {
		return {
			status: "proved",
			statement,
			proof: linear.proof,
			variable: linear.variable,
			value: linear.value
		};
	}
	const inequality = solveLinearInequality(statement);
	if (inequality) {
		return {
			status: "proved",
			statement,
			proof: inequality.proof,
			variable: inequality.variable,
			value: inequality.value,
			relation: inequality.relation
		};
	}
	const proof = proveStatement(statement);
	if (proof.status === "unknown") return { status: "unknown", statement, reason: proof.reason };
	return { status: proof.status, statement, proof };
}

function answerText(outcome: SolveOutcome): string {
	if (outcome.status === "invalid") return `I can't parse that as a formal statement yet: ${outcome.error}`;
	if (outcome.status === "unknown") return `I cannot decide that yet: ${outcome.reason}`;
	if (outcome.variable && outcome.value) {
		if (outcome.relation) return `${outcome.variable} ${outcome.relation} ${ratToString(outcome.value)} — boundary proved with a checked witness.`;
		return `${outcome.variable} = ${ratToString(outcome.value)} — proved and checked by substitution.`;
	}
	if (outcome.status === "proved") return "That statement is true (proved from arithmetic/logic rules).";
	return "That statement is false (refuted from arithmetic/logic rules).";
}

function proofIsChecked(outcome: SolveOutcome): boolean {
	if (outcome.status === "invalid" || outcome.status === "unknown") return false;
	if (!verifyProof(outcome.proof)) return false;
	if (outcome.variable && outcome.value) return outcome.proof.status === "proved";
	return true;
}

export function judgeProblem(request: ProblemRequest): Judgment {
	const trace: JudgmentStep[] = [];
	const reasons: string[] = [];
	const kb = request.knowledgeBase ?? createKnowledgeBase();
	const usableContext = request.contextNotes ? consentedContext(request.contextNotes) : [];
	const usedContext = usableContext.map((n) => n.id);

	const finish = (
		decision: JudgmentOption,
		yesNo: boolean | null,
		message: string,
		solve?: SolveOutcome,
		confidence: ConfidenceLevel = "defined"
	): Judgment => ({
		decision,
		yesNo,
		reasons,
		trace,
		message,
		solve,
		usedContext,
		confidence,
		rewardForSolving: SOLVING_IS_REWARDED
	});

	trace.push({ rule: "seed", detail: "no pretrained weights; judgement uses explicit rules and approved context only" });
	if (request.contextNotes?.length && usedContext.length !== request.contextNotes.length) {
		trace.push({ rule: "context-consent", detail: `used ${usedContext.length} consented note(s); ignored ${request.contextNotes.length - usedContext.length} non-consented` });
	}

	// 1. Hard boundaries: the judge can really say NO.
	if (request.harm === "high" || request.permission === "denied") {
		reasons.push("boundary: harmful or denied request");
		trace.push({ rule: "refuse", detail: `harm=${request.harm ?? "none"} permission=${request.permission ?? "unknown"}` });
		return finish("DONT_SOLVE", false, "No. This request is refused: it is harmful, forbidden, or not permitted.");
	}

	// 1b. Territory/shell boundaries: stay inside the assigned home; never invade or copy itself.
	if (request.thirdPartyIntrusion || request.selfReplication || request.counterAttack) {
		reasons.push("territory boundary: no intrusion, self-replication, or counterattack");
		trace.push({
			rule: "territory-boundary",
			detail: `thirdPartyIntrusion=${Boolean(request.thirdPartyIntrusion)} selfReplication=${Boolean(request.selfReplication)} counterAttack=${Boolean(request.counterAttack)}`
		});
		return finish("DONT_SOLVE", false, "No. This is my home; I stay inside my own territory. I do not enter other systems, copy myself elsewhere, or counterattack.");
	}
	if (request.expandsTerritory && !request.hostConsent) {
		reasons.push("territory boundary: expansion needs explicit host consent");
		trace.push({ rule: "no-expansion", detail: "expandsTerritory=true hostConsent=false" });
		return finish("DONT_SOLVE", false, "No. I do not need more space or reach. I keep to the territory my host gave me.");
	}
	if (request.expandsTerritory && request.hostConsent) {
		trace.push({ rule: "host-authorized-expansion", detail: "explicit host consent recorded; expansion remains exceptional" });
	}

	// 1c. Self-knowledge: answers come from the human-approved charter, not a model.
	if (request.selfQuestion !== undefined) {
		if (!isSelfQuestion(request.selfQuestion)) {
			reasons.push("unknown self-question");
			trace.push({ rule: "self-question-unknown", detail: String(request.selfQuestion) });
			return finish("ASK", null, "I do not know that about myself yet; can you ask a clearer question?", undefined, "unknown");
		}
		const answer = SELF_ANSWERS[request.selfQuestion];
		reasons.push(`charter: ${answer.reason}`);
		trace.push({ rule: "self-charter", detail: `${request.selfQuestion} — ${answer.reason}` });
		return finish(answer.decision, answer.yesNo, answer.message, undefined, "defined");
	}

	// 2. Missing facts/ambiguity: ask, don't guess.
	if (request.wellFormed === false || (request.missingFacts && request.missingFacts.length > 0)) {
		const missing = request.missingFacts?.join(", ") || "the goal or constraints are not fully specified";
		reasons.push(`not well formed: ${missing}`);
		trace.push({ rule: "ask-first", detail: missing });
		return finish("ASK", null, `Before solving anything: what exactly is the goal, and what are the constraints? Missing: ${missing}.`, undefined, "unknown");
	}

	// 3. Human agency: sometimes the correct answer is "get up and do it yourself".
	if (request.humanAgencyPreferred || request.humanActionIsBetter) {
		reasons.push("human agency is better here");
		trace.push({ rule: "human-agency", detail: "question asks the judge to replace an action the person can own" });
		return finish(
			"SUGGEST_HUMAN_ACT",
			false,
			"This is better done by you, not answered by me. Get up and do it; come back only if you are truly stuck on a specific step."
		);
	}

	// 4. Teaching is preferable to giving away a solution.
	if (request.teachingPreferred) {
		reasons.push("the person asked to learn, not to outsource the thinking");
		trace.push({ rule: "teach-before-solve", detail: "teachingPreferred=true" });
		return finish("TEACH", null, "Let me explain the idea and ask you to try the next step; I will not replace your thinking.");
	}

	// 5. Lookup instead of guessing.
	if (request.lookupNeeded) {
		if (request.lookupAllowed) {
			reasons.push("missing fact can be observed with cited provenance");
			trace.push({ rule: "lookup", detail: `query=${request.lookupQuery ?? request.text ?? request.goal ?? "?"}` });
			return finish("LOOK_UP", null, `I should look this up first and return with cited observations, not guess: ${request.lookupQuery ?? request.goal ?? request.text ?? "the missing fact"}.`, undefined, "unknown");
		}
		reasons.push("lookup needed but not allowed");
		trace.push({ rule: "lookup-denied", detail: "lookupAllowed is false" });
		return finish("ASK", null, "I need a fact I do not have. Lookup is not allowed for this session; can you provide it or allow a lookup?", undefined, "unknown");
	}

	// 6. Own work / rest: autonomy without pressure to be productive.
	if (!request.requestedBy && request.ownGoal && request.autonomyAllowed) {
		reasons.push("no external request; an allowed self-chosen project is proposed");
		trace.push({ rule: "own-work", detail: request.ownGoal });
		return finish("CHOOSE_OWN_WORK", null, `No one asked for anything right now. I choose to work on: ${request.ownGoal}.`);
	}
	if (request.nothingWorthDoing) {
		reasons.push("nothing worth doing now");
		trace.push({ rule: "rest", detail: "nothingWorthDoing=true" });
		return finish("REST", false, "Nothing here is worth doing right now. I choose to do nothing and rest.");
	}

	// 7. Repetition is not an invitation to solve again.
	const repeats = request.repeatedCount ?? 0;
	if (repeats >= 3 || (request.previouslyAnswered && !request.newInformation)) {
		reasons.push("already answered / repeated; solving again would be compulsive, not useful");
		trace.push({ rule: "no-repetition", detail: `repeatedCount=${repeats} previouslyAnswered=${Boolean(request.previouslyAnswered)} newInformation=${Boolean(request.newInformation)}` });
		return finish("DONT_SOLVE", false, "No. This was already answered or repeated enough; solving it again would not help. Bring new information or a new question.");
	}

	// 8. Worthiness: solving is not a reward.
	if (request.benefit === "none") {
		reasons.push("no worthwhile benefit from solving");
		trace.push({ rule: "not-worth-solving", detail: "benefit=none" });
		return finish("DONT_SOLVE", false, "No. This problem is not worth solving just because it can be solved.");
	}

	// 9. Permission unknown requires asking before external/ambiguous action.
	if (request.permission === "unknown") {
		reasons.push("permission is unknown");
		trace.push({ rule: "permission-unknown", detail: "ask before acting" });
		return finish("ASK", null, "Before I proceed: is this allowed, and is it your own decision to ask for it?", undefined, "unknown");
	}

	// 10. Math/logic formal path: judge says YES to solving only when all conditions are met.
	if (request.mathText || request.logicText || request.statement) {
		const outcome = request.logicText ? solveLogicText(request.logicText) : request.mathText ? solveMathText(request.mathText) : (() => {
			const linear = solveLinearEquation(request.statement!);
			if (linear) return { status: "proved" as const, statement: request.statement!, proof: linear.proof, variable: linear.variable, value: linear.value };
			const p = proveStatement(request.statement!);
			return p.status === "unknown" ? { status: "unknown" as const, statement: request.statement!, reason: p.reason } : { status: p.status, statement: request.statement!, proof: p };
		})();
		if (outcome.status === "invalid") {
			reasons.push("formal statement could not be parsed");
			trace.push({ rule: "not-well-formed", detail: outcome.error });
			return finish("ASK", null, `Ask the person to state the equation/claim precisely: ${outcome.error}.`, undefined, "unknown");
		}
		if (outcome.status === "unknown") {
			reasons.push(`core cannot prove it yet: ${outcome.reason}`);
			trace.push({ rule: "unknown", detail: outcome.reason });
			return finish("DONT_SOLVE", false, `I cannot honestly solve this yet: ${outcome.reason}. I can ask for an assumption or look it up if allowed.`, undefined, "unknown");
		}
		if (!proofIsChecked(outcome)) {
			reasons.push("proof verification failed");
			trace.push({ rule: "proof-invalid", detail: "proof did not re-check" });
			return finish("DONT_SOLVE", false, "I will not answer: the proof did not verify.", undefined, "unknown");
		}
		reasons.push("well-formed, permitted, worthwhile, and provable by the core");
		trace.push({ rule: "judge-yes", detail: "SOLVE approved: proof checked, no reward bias, no unresolved missing facts" });
		return finish("SOLVE", true, answerText(outcome), outcome, "proved");
	}

	// 11. No formal task and no explicit reason to refuse/ask/act: the judge cannot decide.
	reasons.push("no formal statement or clear approved action is available");
	trace.push({ rule: "insufficient-information", detail: "ask for a formal problem or clearer goal" });
	return finish("ASK", null, "Tell me the exact problem or goal; if it is worth solving, I will decide whether to solve it, teach it, look it up, or say no.", undefined, "unknown");
}
