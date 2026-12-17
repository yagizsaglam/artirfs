import { json } from "@sveltejs/kit";
import { z } from "zod";
import { answerWorldQuestion, WORLD_ASPECTS } from "@artirfs/core";
import { loadActiveWorldPacks } from "#lib/server/world";
import { checkRateLimit, rateLimitKey } from "#lib/server/rate-limit";
import { clientIp } from "#lib/server/security";

const worldRequestSchema = z
	.object({
		concept: z.string().min(1).max(80),
		aspect: z.enum(WORLD_ASPECTS).optional()
	})
	.strict();

export const POST = async ({ request }) => {
	const ip = clientIp(request.headers) ?? "unknown";
	const limit = checkRateLimit(rateLimitKey("core-world", ip), 60, 60_000);
	if (!limit.ok) {
		return json({ error: "too many world questions — wait a moment" }, { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } });
	}
	const parsed = worldRequestSchema.safeParse(await request.json().catch(() => null));
	if (!parsed.success) return json({ error: "invalid request" }, { status: 400 });
	const packs = loadActiveWorldPacks();
	const result = answerWorldQuestion(packs, parsed.data);
	return json({ ok: true, core: "world-seed-v0.1", ...result }, { headers: { "Cache-Control": "no-store" } });
};
