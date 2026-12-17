export type OpeningDecision = {
	allowed: boolean;
	status: number;
	rule: "public-read" | "public-auth-endpoint" | "human-auth" | "admin-key" | "signed-node" | "boundary-refusal" | "unknown-route";
	message: string;
	event: { type: "boundary_refusal" | "allowed"; path: string; method: string; reason: string } | null;
};

const PUBLIC_READ_API = [
	"/api/config",
	"/api/territory",
	"/api/nodes",
	"/api/design/public",
	"/api/artifacts",
	"/api/blobs",
	"/api/auth",
	"/api/password-status"
];
const PUBLIC_WRITE_API = ["/api/security/report", "/api/core/judge", "/api/core/world", "/api/core/talk"];

const HUMAN_AUTH_API = [
	"/api/ideas",
	"/api/profile",
	"/api/design",
	"/api/artifacts",
	"/api/vault",
	"/api/chat",
	"/api/circle",
	"/api/security/events",
	"/api/nodes/jobs"
];
const SIGNED_NODE_API = ["/api/nodes/jobs/claim"];

const isRead = (method: string) => method === "GET" || method === "HEAD";

function matches(pathname: string, prefix: string): boolean {
	return pathname === prefix || pathname.startsWith(prefix + "/");
}

export function isSignedNodePath(pathname: string): boolean {
	return SIGNED_NODE_API.some((p) => matches(pathname, p)) || /^\/api\/nodes\/jobs\/[^/]+\/result$/.test(pathname);
}

export function evaluateOpening(input: {
	method: string;
	path: string;
	authenticatedHuman?: boolean;
	signedNode?: boolean;
	adminKey?: boolean;
}): OpeningDecision {
	const method = input.method.toUpperCase();
	const path = input.path.split("?")[0] || "/";

	// Public read-only pages, static assets, docs, and public read APIs.
	if (isRead(method)) {
		if (!path.startsWith("/api/")) {
			return { allowed: true, status: 200, rule: "public-read", message: "public read-only opening", event: null };
		}
		if (PUBLIC_READ_API.some((p) => matches(path, p))) {
			return { allowed: true, status: 200, rule: "public-read", message: "public read-only API opening", event: null };
		}
	}

	// Auth endpoints and metadata-only security reporting must work before login.
	if (path.startsWith("/api/auth/") || PUBLIC_WRITE_API.some((p) => matches(path, p))) {
		return { allowed: true, status: 200, rule: "public-auth-endpoint", message: "public auth/report opening", event: null };
	}

	// Admin key requests are accepted only for node-job/admin APIs; endpoint still verifies the key.
	if (input.adminKey && (matches(path, "/api/nodes/jobs") || matches(path, "/api/security/events"))) {
		return { allowed: true, status: 200, rule: "admin-key", message: "admin-key opening; endpoint verifies the key", event: null };
	}

	// Signed donor-node job endpoints; endpoint verifies the Ed25519 signature.
	if (isSignedNodePath(path)) {
		if (input.signedNode) {
			return { allowed: true, status: 200, rule: "signed-node", message: "signed donor-node opening", event: null };
		}
		return {
			allowed: false,
			status: 403,
			rule: "boundary-refusal",
			message: "No. This is my home; use your own space.",
			event: { type: "boundary_refusal", path, method, reason: "unsigned machine/node request" }
		};
	}

	// Authenticated human APIs.
	if (HUMAN_AUTH_API.some((p) => matches(path, p))) {
		if (input.authenticatedHuman) {
			return { allowed: true, status: 200, rule: "human-auth", message: "authenticated human opening", event: null };
		}
		return {
			allowed: false,
			status: 401,
			rule: "human-auth",
			message: "authenticate as a human first — this opening belongs to artirfs's home.",
			event: { type: "boundary_refusal", path, method, reason: "unauthenticated human route" }
		};
	}

	if (!path.startsWith("/api/")) {
		return {
			allowed: false,
			status: 405,
			rule: "unknown-route",
			message: "only read-only page openings are public. This is my home; use your own space.",
			event: { type: "boundary_refusal", path, method, reason: "non-read page method" }
		};
	}
	return {
		allowed: false,
		status: 403,
		rule: "boundary-refusal",
		message: "No. This is my home; use your own space.",
		event: { type: "boundary_refusal", path, method, reason: "unlisted API opening" }
	};
}
