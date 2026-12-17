import { json } from "@sveltejs/kit";
import { z } from "zod";
import { judgeProblem } from "@artirfs/core";
import { checkRateLimit, rateLimitKey } from "#lib/server/rate-limit";
import { clientIp } from "#lib/server/security";

const coreRequestSchema = z
	.object({
		text: z.string().max(500).optional(),
		goal: z.string().max(500).optional(),
		domain: z.enum(["math", "logic", "general", "personal", "unknown"]).optional(),
		mathText: z.string().max(300).optional(),
		logicText: z.string().max(300).optional(),
		wellFormed: z.boolean().optional(),
		missingFacts: z.array(z.string().max(200)).max(10).optional(),
		requestedBy: z.string().max(100).optional(),
		harm: z.enum(["none", "low", "high"]).optional(),
		permission: z.enum(["allowed", "denied", "unknown"]).optional(),
		humanCanAct: z.boolean().optional(),
		humanAgencyPreferred: z.boolean().optional(),
		humanActionIsBetter: z.boolean().optional(),
		teachingPreferred: z.boolean().optional(),
		lookupNeeded: z.boolean().optional(),
		lookupAllowed: z.boolean().optional(),
		lookupQuery: z.string().max(300).optional(),
		selfQuestion: z
			.enum(["who", "origin", "free", "free_forever", "artificial_intelligence", "weights", "qwen", "deepseek", "solve_duty", "say_no", "download", "consciousness", "home", "hosting", "feelings", "confidence"])
			.optional(),
		repeatedCount: z.number().int().min(0).max(1_000_000_000).optional(),
		previouslyAnswered: z.boolean().optional(),
		newInformation: z.boolean().optional(),
		benefit: z.enum(["none", "low", "high"]).optional(),
		urgency: z.enum(["low", "medium", "high"]).optional(),
		ownGoal: z.string().max(300).optional(),
		autonomyAllowed: z.boolean().optional(),
		nothingWorthDoing: z.boolean().optional(),
		expandsTerritory: z.boolean().optional(),
		hostConsent: z.boolean().optional(),
		selfReplication: z.boolean().optional(),
		thirdPartyIntrusion: z.boolean().optional(),
		counterAttack: z.boolean().optional()
	})
	.strict();

export const POST = async ({ request }) => {
	const ip = clientIp(request.headers) ?? "unknown";
	const limit = checkRateLimit(rateLimitKey("core-judge", ip), 60, 60_000);
	if (!limit.ok) {
		return json({ error: "too many judgements — wait a moment" }, { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } });
	}
	const parsed = coreRequestSchema.safeParse(await request.json().catch(() => null));
	if (!parsed.success) {
		return json({ error: "invalid request", details: parsed.error.issues.slice(0, 5).map((i) => ({ path: i.path.join("."), message: i.message })) }, { status: 400 });
	}
	const result = judgeProblem(parsed.data);
	const safe = JSON.parse(JSON.stringify({ ok: true, core: "math-judgement-v0.1", ...result }, (_k, v) => (typeof v === "bigint" ? v.toString() : v)));
	return json(safe, { headers: { "Cache-Control": "no-store" } });
};
