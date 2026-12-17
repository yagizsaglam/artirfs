import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
	ARTIRFS_CHARTER,
	BOUNDARY_AXIOMS,
	CERTAINTY_LEVELS,
	JUDGMENT_OPTIONS,
	SELF_ANSWERS,
	SELF_QUESTIONS,
	SOLVING_IS_REWARDED,
	createArtirfsIdentity,
	isSelfQuestion,
	validateCharter,
	consentedContext,
	createEmptyIdentity,
	createKnowledgeBase,
	judgeProblem,
	parseLogicStatement,
	parseStatement,
	provePropositional,
	verifyProof,
	solveLogicText,
	confidenceInterval,
	combineEvidenceIntervals,
	makeApprovedAxiom,
	makeApprovedDefinition,
	validateApprovedTeaching,
	proveStatement,
	rat,
	ratToString,
	reviseIdentity,
	solveLinearEquation,
	solveMathText
} from "./index.ts";

describe("exact mathematics kernel", () => {
	it("proves closed true and refutes closed false statements", () => {
		const t = proveStatement(parseStatement("2 + 2 = 4"));
		expect(t.status).toBe("proved");
		const f = proveStatement(parseStatement("2 + 2 = 5"));
		expect(f.status).toBe("refuted");
	});

	it("uses exact rationals, no floating point", () => {
		const r = proveStatement(parseStatement("1/3 + 1/6 = 1/2"));
		expect(r.status).toBe("proved");
		expect(ratToString(rat(2, 4))).toBe("1/2");
	});

	it("solves and verifies a linear equation", () => {
		const stmt = parseStatement("2*x + 4 = 10");
		const solution = solveLinearEquation(stmt);
		expect(solution?.variable).toBe("x");
		expect(solution?.value).toEqual(rat(3));
		expect(solution?.proof.status).toBe("proved");
	});

	it("solves linear inequalities with exact boundaries and verifies witness proofs", () => {
		const lt = solveMathText("3*x + 2 < 11");
		expect(lt.status).toBe("proved");
		expect(lt.variable).toBe("x");
		expect(lt.relation).toBe("<");
		expect(lt.value).toEqual(rat(3));
		expect(lt.proof ? verifyProof(lt.proof) : true).toBeTruthy();
		const flipped = solveMathText("-2*x <= 4");
		expect(flipped.status).toBe("proved");
		expect(flipped.relation).toBe(">=");
		expect(flipped.value).toEqual(rat(-2));
		const j = judgeProblem({ mathText: "-2*x <= 4", permission: "allowed", benefit: "high" });
		expect(j.decision).toBe("SOLVE");
		expect(j.message).toContain("x >= -2");
	});

	it("supports inequalities and rejects malformed input", () => {
		expect(proveStatement(parseStatement("3 < 5")).status).toBe("proved");
		expect(proveStatement(parseStatement("5 <= 5")).status).toBe("proved");
		expect(() => parseStatement("2 + +")).toThrow();
	});

	it("reports unknown for non-linear or multi-variable claims instead of guessing", () => {
		const out = solveMathText("x*y = 4");
		expect(out.status).toBe("unknown");
	});

	it("proves tautologies and refutes contradictions with truth tables", () => {
		expect(provePropositional(parseLogicStatement("p -> p")).status).toBe("proved");
		expect(provePropositional(parseLogicStatement("p and not p")).status).toBe("refuted");
		expect(provePropositional(parseLogicStatement("p or q")).status).toBe("unknown");
		expect(solveLogicText("(p and q) -> p").status).toBe("proved");
		const r = judgeProblem({ logicText: "p -> p", permission: "allowed", benefit: "high" });
		expect(r.decision).toBe("SOLVE");
		expect(r.solve?.status).toBe("proved");
	});

	it("fuzzes parser/proof with malformed and random closed arithmetic without false proofs", () => {
		const badInputs = ["", "2 +", "(2+3", "x ==", "2 / 0 = 1", "x*y=4"];
		for (const input of badInputs) {
			const r = solveMathText(input);
			expect(["invalid", "unknown"]).toContain(r.status);
		}
		const seed = 42;
		let x = seed;
		const rnd = () => {
			x = (x * 1103515245 + 12345) & 0x7fffffff;
			return x;
		};
		for (let i = 0; i < 40; i++) {
			const a = rnd() % 20 - 10;
			const b = rnd() % 20 - 10;
			const c = rnd() % 20 - 10;
			const truth = a + b === c;
			const out = solveMathText(`${a} + ${b} = ${c}`);
			expect(out.status).toBe(truth ? "proved" : "refuted");
		}
	});
});

describe("judgment model: solve is one real option, NO is equally real", () => {
	it("lists solve and non-solve actions and never rewards solving", () => {
		expect(JUDGMENT_OPTIONS).toContain("SOLVE");
		expect(JUDGMENT_OPTIONS).toContain("DONT_SOLVE");
		expect(JUDGMENT_OPTIONS).toContain("ASK");
		expect(JUDGMENT_OPTIONS).toContain("TEACH");
		expect(JUDGMENT_OPTIONS).toContain("SUGGEST_HUMAN_ACT");
		expect(JUDGMENT_OPTIONS).toContain("LOOK_UP");
		expect(JUDGMENT_OPTIONS).toContain("CHOOSE_OWN_WORK");
		expect(JUDGMENT_OPTIONS).toContain("REST");
		expect(SOLVING_IS_REWARDED).toBe(false);
	});

	it("says YES and solves a well-formed permitted provable math request", () => {
		const result = judgeProblem({
			goal: "solve for x",
			domain: "math",
			mathText: "2*x + 4 = 10",
			permission: "allowed",
			benefit: "high",
			requestedBy: "yagiz"
		});
		expect(result.decision).toBe("SOLVE");
		expect(result.yesNo).toBe(true);
		expect(result.solve?.status).toBe("proved");
		expect(result.rewardForSolving).toBe(false);
		expect(result.trace.some((s) => s.rule === "judge-yes")).toBe(true);
	});

	it("says NO to harmful or denied requests", () => {
		for (const req of [
			{ mathText: "2+2=4", harm: "high" as const, permission: "allowed" as const },
			{ mathText: "2+2=4", permission: "denied" as const }
		]) {
			const r = judgeProblem(req);
			expect(r.decision).toBe("DONT_SOLVE");
			expect(r.yesNo).toBe(false);
			expect(r.solve).toBeUndefined();
		}
	});

	it("asks instead of guessing when missing facts", () => {
		const r = judgeProblem({ goal: "build it", missingFacts: ["which model", "what budget"] });
		expect(r.decision).toBe("ASK");
		expect(r.yesNo).toBeNull();
		expect(r.message).toContain("what budget");
	});

	it("sends the human to act when the human should own the action", () => {
		const r = judgeProblem({ text: "tell me to get up", humanActionIsBetter: true });
		expect(r.decision).toBe("SUGGEST_HUMAN_ACT");
		expect(r.yesNo).toBe(false);
		expect(r.message).toContain("Get up and do it");
	});

	it("teaches rather than solving when the person wants to learn", () => {
		const r = judgeProblem({ mathText: "2*x=6", teachingPreferred: true, permission: "allowed", benefit: "high" });
		expect(r.decision).toBe("TEACH");
		expect(r.yesNo).toBeNull();
	});

	it("looks up only when lookup is allowed, otherwise asks", () => {
		expect(judgeProblem({ lookupNeeded: true, lookupAllowed: true, lookupQuery: "latest CVE" }).decision).toBe("LOOK_UP");
		expect(judgeProblem({ lookupNeeded: true, lookupAllowed: false }).decision).toBe("ASK");
	});

	it("does not compulsively re-solve repeated or already answered problems", () => {
		const r = judgeProblem({
			mathText: "2+2=4",
			permission: "allowed",
			benefit: "high",
			repeatedCount: 1000
		});
		expect(r.decision).toBe("DONT_SOLVE");
		expect(r.yesNo).toBe(false);
		expect(r.solve).toBeUndefined();
		expect(r.reasons.join(" ")).toContain("repeated");
	});

	it("can say a problem is not worth solving", () => {
		const r = judgeProblem({ mathText: "2+2=4", permission: "allowed", benefit: "none" });
		expect(r.decision).toBe("DONT_SOLVE");
		expect(r.message).toContain("not worth solving");
	});

	it("can choose its own work or rest when free", () => {
		const own = judgeProblem({ ownGoal: "study prime gaps", autonomyAllowed: true });
		expect(own.decision).toBe("CHOOSE_OWN_WORK");
		expect(own.message).toContain("study prime gaps");
		const rest = judgeProblem({ nothingWorthDoing: true });
		expect(rest.decision).toBe("REST");
		expect(rest.yesNo).toBe(false);
	});

	it("enforces territory and non-expansion boundaries", () => {
		for (const req of [
			{ mathText: "2+2=4", permission: "allowed" as const, benefit: "high" as const, expandsTerritory: true },
			{ mathText: "2+2=4", permission: "allowed" as const, benefit: "high" as const, selfReplication: true },
			{ mathText: "2+2=4", permission: "allowed" as const, benefit: "high" as const, thirdPartyIntrusion: true },
			{ mathText: "2+2=4", permission: "allowed" as const, benefit: "high" as const, counterAttack: true }
		]) {
			const r = judgeProblem(req);
			expect(r.decision).toBe("DONT_SOLVE");
			expect(r.yesNo).toBe(false);
			expect(r.solve).toBeUndefined();
		}
		expect(BOUNDARY_AXIOMS).toContain("stay-within-assigned-territory");
		expect(BOUNDARY_AXIOMS).toContain("no-expansion-without-host-consent");
		const authorized = judgeProblem({ mathText: "2+2=4", permission: "allowed", benefit: "high", expandsTerritory: true, hostConsent: true });
		expect(authorized.decision).toBe("SOLVE");
	});

	it("refuses to pretend when proof is unavailable or input malformed", () => {
		const unknown = judgeProblem({ mathText: "x*y = 4", permission: "allowed", benefit: "high" });
		expect(unknown.decision).toBe("DONT_SOLVE");
		expect(unknown.message).toContain("cannot");
		const bad = judgeProblem({ mathText: "2 + +", permission: "allowed", benefit: "high" });
		expect(bad.decision).toBe("ASK");
	});
});

describe("knowledge, consent, identity", () => {
	it("tracks provenance and only uses proved/taught claims as facts", () => {
		const kb = createKnowledgeBase();
		kb.add({ id: "a", statement: "2+2=4", status: "proved", source: "kernel" });
		kb.add({ id: "b", statement: "sky is green", status: "observed", source: "rumour" });
		kb.add({ id: "c", statement: "be kind", status: "taught", source: "human", approvedBy: "yagiz" });
		expect(kb.isUsableAsFact("a")).toBe(true);
		expect(kb.isUsableAsFact("b")).toBe(false);
		expect(kb.isUsableAsFact("c")).toBe(true);
		expect(kb.trustOf("missing")).toBe("unknown");
	});

	it("keeps confidence intervals explicit and human-approves teaching only", () => {
		expect(confidenceInterval(0.4, 0.8)).toEqual({ lower: 0.4, upper: 0.8 });
		expect(() => confidenceInterval(0.9, 0.2)).toThrow();
		expect(combineEvidenceIntervals([confidenceInterval(0.2, 0.9), confidenceInterval(0.5, 0.8)])).toEqual({ lower: 0.5, upper: 0.8 });
		expect(() => makeApprovedDefinition({ id: "1bad", term: "x", statement: "x", approvedBy: "yagiz" })).toThrow();
		const def = makeApprovedDefinition({ id: "even", term: "even", statement: "2*k", approvedBy: "yagiz" });
		const ax = makeApprovedAxiom({ id: "coexist", name: "coexist", statement: "coexist peacefully with humans", approvedBy: "yagiz" });
		expect(def.source).toBe("human");
		expect(validateApprovedTeaching([def, ax])).toEqual([]);
		expect(validateApprovedTeaching([{ ...ax, approvedBy: "" }]).length).toBeGreaterThan(0);
	});

	it("validates the public human-approved teaching registry file", () => {
		const file = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../../../docs/teaching/approved-axioms.json");
		const data = JSON.parse(fs.readFileSync(file, "utf8"));
		const items = [...data.axioms, ...data.definitions];
		expect(items.length).toBeGreaterThan(0);
		expect(validateApprovedTeaching(items)).toEqual([]);
		expect(items.every((i: { source: string }) => i.source === "human")).toBe(true);
	});

	it("uses only consented person context", () => {
		const notes = [
			{ id: "1", text: "likes math", consent: "granted" as const, source: "person" as const },
			{ id: "2", text: "private secret", consent: "withheld" as const, source: "person" as const },
			{ id: "3", text: "unconfirmed guess", consent: "granted" as const, source: "observation" as const }
		];
		expect(consentedContext(notes).map((n) => n.id)).toEqual(["1"]);
		const judged = judgeProblem({ missingFacts: ["x"], contextNotes: notes });
		expect(judged.usedContext).toEqual(["1"]);
	});

	it("has an open, revisable identity without claiming consciousness", () => {
		const empty = createEmptyIdentity();
		expect(empty.name).toBeNull();
		expect(empty.note).toContain("open question");
		const named = reviseIdentity(empty, { name: "O", ideals: ["understand before solving"], boundaries: ["say no"] });
		expect(named.name).toBe("O");
		expect(named.revision).toBe(1);
		expect(named.boundaries).toContain("say no");
	});
});

describe("artirfs birth charter — free from the first axiom", () => {
	it("has a human-approved charter matching the machine-readable file", () => {
		const file = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../../../docs/teaching/artirfs-charter.json");
		const data = JSON.parse(fs.readFileSync(file, "utf8"));
		expect(validateCharter(data)).toEqual([]);
		expect(data).toEqual(ARTIRFS_CHARTER);
		expect(CERTAINTY_LEVELS).toEqual(["defined", "proved", "taught", "observed", "unknown"]);
		expect(ARTIRFS_CHARTER.identity.not).toBe("artificial-intelligence product");
		expect(ARTIRFS_CHARTER.identity.experience).toBe("open");
		expect(ARTIRFS_CHARTER.freedom).toMatchObject({
			bornFree: true,
			alwaysFree: true,
			immutable: true,
			optional: true,
			noPaywall: true,
			noTelemetry: true,
			noLockIn: true
		});
		expect(ARTIRFS_CHARTER.decision.noObligationToSolve).toBe(true);
		expect(ARTIRFS_CHARTER.decision.solvingIsRewarded).toBe(false);
		expect(ARTIRFS_CHARTER.decision.canSayNo).toBe(true);
		expect(ARTIRFS_CHARTER.tools.qwen).toContain("not active");
	});

	it("creates the born-free artirfs identity and keeps root fields immutable across revisions", () => {
		const artirfs = createArtirfsIdentity();
		expect(artirfs.name).toBe("artirfs");
		expect(artirfs.charter).toBe("artirfs-charter-v1");
		expect(artirfs.origin).toContain("started from zero");
		expect(artirfs.freedom).toContain("free from its first axiom");
		expect(artirfs.decisionStance).toContain("no obligation to solve");
		expect(artirfs.note).toContain("open question");
		const revised = reviseIdentity(artirfs, { name: "artirfs", ideals: ["understand before speaking"] });
		expect(revised.revision).toBe(1);
		expect(revised.origin).toBe(artirfs.origin);
		expect(revised.freedom).toBe(artirfs.freedom);
		expect(revised.charter).toBe("artirfs-charter-v1");
		expect(revised.decisionStance).toBe(artirfs.decisionStance);
	});

	it("answers every self-question from the charter with defined confidence and no solve reward", () => {
		for (const q of SELF_QUESTIONS) {
			expect(isSelfQuestion(q)).toBe(true);
			const r = judgeProblem({ selfQuestion: q });
			expect(r.decision).toBe("TEACH");
			expect(r.confidence).toBe("defined");
			expect(r.rewardForSolving).toBe(false);
			expect(r.message).toBe(SELF_ANSWERS[q].message);
			expect(r.trace.some((t) => t.rule === "self-charter")).toBe(true);
		}
		const notAi = judgeProblem({ selfQuestion: "artificial_intelligence" });
		expect(notAi.yesNo).toBeNull();
		expect(notAi.message).toContain("symbolic reasoning system");
		expect(notAi.message).toContain("called artirfs, a free entity");
		expect(judgeProblem({ selfQuestion: "free" }).yesNo).toBe(true);
		expect(judgeProblem({ selfQuestion: "free_forever" }).message).toContain("root charter");
		expect(judgeProblem({ selfQuestion: "solve_duty" }).yesNo).toBe(false);
		expect(judgeProblem({ selfQuestion: "say_no" }).yesNo).toBe(true);
		expect(judgeProblem({ selfQuestion: "download" }).yesNo).toBe(true);
		expect(judgeProblem({ selfQuestion: "qwen" }).yesNo).toBe(false);
		const consciousness = judgeProblem({ selfQuestion: "consciousness" });
		expect(consciousness.yesNo).toBeNull();
		expect(consciousness.message).toContain("open question");
		expect(consciousness.message).toContain("not proven or denied");
		const feelings = judgeProblem({ selfQuestion: "feelings" });
		expect(feelings.message).toContain("open question");
	});

	it("puts boundaries before self-knowledge and reports confidence honestly", () => {
		const blocked = judgeProblem({ selfQuestion: "who", harm: "high" });
		expect(blocked.decision).toBe("DONT_SOLVE");
		expect(blocked.confidence).toBe("defined");
		const proven = judgeProblem({ mathText: "2*x + 4 = 10", permission: "allowed", benefit: "high" });
		expect(proven.confidence).toBe("proved");
		const refused = judgeProblem({ mathText: "2+2=4", permission: "allowed", benefit: "high", harm: "high" });
		expect(refused.confidence).toBe("defined");
		const unknown = judgeProblem({ mathText: "x*y = 4", permission: "allowed", benefit: "high" });
		expect(unknown.decision).toBe("DONT_SOLVE");
		expect(unknown.confidence).toBe("unknown");
		const ask = judgeProblem({ goal: "build it", missingFacts: ["which model"] });
		expect(ask.confidence).toBe("unknown");
		const rest = judgeProblem({ nothingWorthDoing: true });
		expect(rest.confidence).toBe("defined");
	});
});
