import type { Handle } from "@sveltejs/kit/hooks";
import { getAuth } from "#lib/server/auth";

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
	return resolve(event);
};
