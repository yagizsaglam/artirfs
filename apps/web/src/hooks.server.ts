import type { Handle } from "@sveltejs/kit/hooks";
import { getAuth } from "#lib/server/auth";
import { logSecurityEvent } from "#lib/server/security";
import { evaluateOpening, territoryRoot, verifyTerritory } from "@artirfs/shell";

const TERRITORY = verifyTerritory(territoryRoot(process.cwd()));
if (!TERRITORY.ok) console.error("[shell] territory verification failed:", TERRITORY.errors.join("; "));

const SECURITY_HEADERS: Record<string, string> = {
	"X-Content-Type-Options": "nosniff",
	"Referrer-Policy": "strict-origin-when-cross-origin",
	"Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
	"Strict-Transport-Security": "max-age=63072000; includeSubDomains"
};

export const handle: Handle = async ({ event, resolve }) => {
	event.setHeaders(SECURITY_HEADERS);
	if (!TERRITORY.ok) {
		return new Response(JSON.stringify({ error: "territory verification failed — shell locked", boundary: "territory" }), {
			status: 503,
			headers: { ...SECURITY_HEADERS, "content-type": "application/json; charset=utf-8" }
		});
	}
	const session = await getAuth().api.getSession({ headers: event.request.headers });
	event.locals.user = session?.user ?? null;
	event.locals.session = session?.session ?? null;
	const headers = event.request.headers;
	const signedNode = headers.has("x-artirfs-node") && headers.has("x-artirfs-time") && headers.has("x-artirfs-sig");
	const opening = evaluateOpening({
		method: event.request.method,
		path: event.url.pathname,
		authenticatedHuman: Boolean(session?.user),
		signedNode,
		adminKey: headers.has("x-artirfs-admin-key")
	});
	if (!opening.allowed) {
		if (opening.event?.type === "boundary_refusal") {
			await logSecurityEvent({
				type: "boundary_refusal",
				severity: "low",
				userId: session?.user.id ?? null,
				path: event.url.pathname,
				headers,
				detail: `${opening.event.method} ${opening.event.path} · ${opening.event.reason}`
			});
		}
		return new Response(JSON.stringify({ error: opening.message, boundary: opening.rule }), {
			status: opening.status,
			headers: { ...SECURITY_HEADERS, "content-type": "application/json; charset=utf-8" }
		});
	}
	const response = await resolve(event);
	if (response.status === 429 && event.url.pathname.startsWith("/api/auth")) {
		void logSecurityEvent({
			type: "rate_limited",
			severity: "medium",
			path: event.url.pathname,
			headers: event.request.headers,
			detail: "auth rate limit returned 429"
		});
	}
	return response;
};
