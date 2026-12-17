import { json } from "@sveltejs/kit";
import { z } from "zod";
import { replyToTalk } from "#lib/server/talk";
import { checkRateLimit, rateLimitKey } from "#lib/server/rate-limit";
import { clientIp } from "#lib/server/security";

const talkRequestSchema = z
	.object({
		message: z
			.string()
			.trim()
			.min(1)
			.max(500)
			.refine((value) => !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value), "invalid control characters")
			.refine((value) => !value.includes("```"), "plain text only — no code fences")
	})
	.strict();

export const POST = async ({ request }) => {
	const ip = clientIp(request.headers) ?? "unknown";
	const limit = checkRateLimit(rateLimitKey("core-talk", ip), 30, 60_000);
	if (!limit.ok) {
		return json({ error: "too many messages — wait a moment" }, { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } });
	}
	const parsed = talkRequestSchema.safeParse(await request.json().catch(() => null));
	if (!parsed.success) return json({ error: "invalid request" }, { status: 400 });
	const result = replyToTalk(parsed.data.message);
	return json({ ...result, core: "talk-v0" }, { headers: { "Cache-Control": "no-store" } });
};
