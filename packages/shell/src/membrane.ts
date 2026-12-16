export type OpeningDecision = {
	allowed: boolean;
	status: number;
	rule: "public-read" | "human-auth" | "signed-node" | "boundary-refusal" | "unknown-route";
	message: string;
	event: { type: "boundary_refusal" | "allowed"; path: string; method: string; reason: string } | null;
};

const PUBLIC_EXACT = new Set([
	"/",
	"/legal",
	"/status",
	"/docs",
	"/download",
	"/healthz",
	"/ledger.json",
	"/anchors.json",
	"/api/territory",
	"/api/config",
	"/api/nodes",
	"/api/design/public"
]);
const PUBLIC_PREFIXES = ["/docs/", "/_app/", "/p/", "/d/", "/icons/", "/downloads/", "/downloads"];

const HUMAN_AUTH_PREFIXES = [
	"/chat",
	"/paper",
	"/auth",
	"/circle",
	"/artifacts",
	"/vault",
	"/ideas",
	"/security",
	"/api/profile",
	"/api/design",
	"/api/ideas",
	"/api/artifacts",
	"/api/vault",
	"/api/chat",
	"/api/circle",
	"/api/security"
];

const SIGNED_NODE_PREFIXES = ["/api/nodes/jobs", "/api/blobs"];

export function isPublicReadPath(pathname: string): boolean {
	return PUBLIC_EXACT.has(pathname) || PUBLIC_PREFIXES.some((p) => pathname.startsWith(p));
}

export function isHumanAuthPath(pathname: string): boolean {
	return HUMAN_AUTH_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + "/"));
}

export function isSignedNodePath(pathname: string): boolean {
	return SIGNED_NODE_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + "/"));
}

/** Controlled openings: only public read paths, authenticated humans, and signed registered nodes. */
export function evaluateOpening(input: {
	method: string;
	path: string;
	authenticatedHuman?: boolean;
	signedNode?: boolean;
}): OpeningDecision {
	const method = input.method.toUpperCase();
	const path = input.path.split("?")[0] || "/";
	const readOnly = method === "GET" || method === "HEAD";
	if (readOnly && isPublicReadPath(path)) {
		return { allowed: true, status: 200, rule: "public-read", message: "public read-only opening", event: null };
	}
	if (isHumanAuthPath(path)) {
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
	if (readOnly) {
		return {
			allowed: false,
			status: 404,
			rule: "unknown-route",
			message: "not an opening. This is my home; only listed openings are visible.",
			event: { type: "boundary_refusal", path, method, reason: "unknown route" }
		};
	}
	return {
		allowed: false,
		status: 403,
		rule: "boundary-refusal",
		message: "No. This is my home; use your own space.",
		event: { type: "boundary_refusal", path, method, reason: "unlisted write/API opening" }
	};
}
