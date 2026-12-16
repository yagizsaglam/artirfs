import { json } from "@sveltejs/kit";
import { getAuth } from "#lib/server/auth";
import { deleteUserDesign, loadUserDesign, saveUserDesign } from "#lib/server/design";
import { checkRateLimit, rateLimitKey } from "#lib/server/rate-limit";
import { logSecurityEvent } from "#lib/server/security";
import { isValidUserDesign } from "#lib/design";

async function sessionUser(request: Request) {
	const session = await getAuth().api.getSession({ headers: request.headers });
	return session?.user ?? null;
}

export const GET = async ({ request }) => {
	const user = await sessionUser(request);
	if (!user) return json({ error: "not signed in" }, { status: 401 });
	const design = await loadUserDesign(user.id);
	return json({ design }, { headers: { "Cache-Control": "no-store" } });
};

export const PUT = async ({ request }) => {
	const user = await sessionUser(request);
	if (!user) return json({ error: "not signed in" }, { status: 401 });
	const limit = checkRateLimit(rateLimitKey("design-put", user.id), 120, 60_000);
	if (!limit.ok) {
		await logSecurityEvent({
			type: "rate_limited",
			severity: "low",
			userId: user.id,
			path: "/api/design",
			headers: request.headers,
			detail: "design update rate limit exceeded"
		});
		return json({ error: "too many design changes — wait a moment" }, { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } });
	}
	const body = await request.json().catch(() => null);
	if (!isValidUserDesign(body)) {
		return json({ error: "invalid design — check tokens and CSS size" }, { status: 400 });
	}
	try {
		const design = await saveUserDesign(user.id, body);
		return json({ design }, { headers: { "Cache-Control": "no-store" } });
	} catch (err) {
		console.error("[design] save failed", err);
		return json({ error: "could not save design right now" }, { status: 500 });
	}
};

export const DELETE = async ({ request }) => {
	const user = await sessionUser(request);
	if (!user) return json({ error: "not signed in" }, { status: 401 });
	const design = await deleteUserDesign(user.id);
	return json({ design }, { headers: { "Cache-Control": "no-store" } });
};
