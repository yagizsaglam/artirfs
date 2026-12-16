import { json } from "@sveltejs/kit";
import { z } from "zod";
import { clientIp, logSecurityEvent } from "#lib/server/security";
import { checkRateLimit, rateLimitKey } from "#lib/server/rate-limit";

const REPORT_TYPES = [
	"paste_blocked",
	"drop_blocked",
	"code_like_input",
	"code_like_reply",
	"artifact_blocked",
	"artifact_ai_claim",
	"prompt_injection_report",
	"other"
] as const;

const reportSchema = z.object({
	type: z.enum(REPORT_TYPES),
	path: z.string().max(120).optional(),
	detail: z.string().max(300).optional()
});

export const POST = async ({ request }) => {
	const parsed = reportSchema.safeParse(await request.json().catch(() => null));
	if (!parsed.success) return json({ error: "invalid body" }, { status: 400 });
	const ip = clientIp(request.headers) ?? "unknown";
	const limit = checkRateLimit(rateLimitKey("security-report", ip), 30, 60_000);
	if (!limit.ok) {
		await logSecurityEvent({
			type: "rate_limited",
			severity: "medium",
			path: "/api/security/report",
			headers: request.headers,
			detail: `security report rate limit exceeded`
		});
		return json({ error: "too many reports — wait a moment" }, { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } });
	}
	const detail = [parsed.data.detail, parsed.data.path ? `path=${parsed.data.path}` : null].filter(Boolean).join(" · ") || null;
	await logSecurityEvent({
		type: parsed.data.type,
		severity: ["code_like_input", "code_like_reply", "artifact_ai_claim", "prompt_injection_report"].includes(parsed.data.type)
			? "medium"
			: "low",
		path: parsed.data.path ?? null,
		headers: request.headers,
		detail
	});
	return json({ ok: true });
};
