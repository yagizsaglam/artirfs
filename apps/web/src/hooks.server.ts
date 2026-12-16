import type { Handle } from "@sveltejs/kit/hooks";
import { getAuth } from "#lib/server/auth";
import { logSecurityEvent } from "#lib/server/security";

const SECURITY_HEADERS: Record<string, string> = {
	"X-Content-Type-Options": "nosniff",
	"X-Frame-Options": "DENY",
	"Referrer-Policy": "strict-origin-when-cross-origin",
	"Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
	"Strict-Transport-Security": "max-age=63072000; includeSubDomains"
};

export const handle: Handle = async ({ event, resolve }) => {
	event.setHeaders(SECURITY_HEADERS);
	const session = await getAuth().api.getSession({ headers: event.request.headers });
	event.locals.user = session?.user ?? null;
	event.locals.session = session?.session ?? null;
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
