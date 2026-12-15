import http from "k6/http";
import { check, sleep } from "k6";

const BASE = __ENV.BASE_URL || "https://artirfs.com";

const strictLatency = __ENV.LATENCY_GATE === "1";

export const options = {
	stages: [
		{ duration: "30s", target: 20 },
		{ duration: "30s", target: 50 },
		{ duration: "30s", target: 20 },
		{ duration: "10s", target: 0 }
	],
	thresholds: strictLatency
		? {
				"http_req_duration{expected_response:true}": ["p(95)<800"],
				"http_req_failed{expected_response:true}": ["rate<0.01"]
			}
		: {
				"http_req_failed{expected_response:true}": ["rate<0.01"]
			}
};

export default function () {
	const r1 = http.get(`${BASE}/`);
	check(r1, { "home 200": (r) => r.status === 200 });
	check(r1, { "csp present": (r) => (r.headers["Content-Security-Policy"] ?? "").includes("default-src") });

	const r2 = http.get(`${BASE}/healthz`);
	check(r2, { "healthz ok": (r) => r.status === 200 && r.json("ok") === true });

	const r3 = http.get(`${BASE}/ledger.json`);
	check(r3, { "ledger serves": (r) => r.status === 200 && Array.isArray(r.json()) });

	const r4 = http.get(`${BASE}/api/vault`, {
		responseCallback: http.expectedStatuses(401)
	});
	check(r4, { "vault guards unauthenticated": (r) => r.status === 401 });

	if (__ITER % 10 === 0) {
		const payload = JSON.stringify({ email: `load-${__VU}@example.com`, password: "wrong-password" });
		const r5 = http.post(
			`${BASE}/api/auth/sign-in/email`,
			payload,
			{
				headers: { "Content-Type": "application/json" },
				responseCallback: http.expectedStatuses(200, 400, 401, 403, 429)
			}
		);
		check(r5, { "sign-in answered": (r) => [200, 400, 401, 403, 429].includes(r.status) });
	}

	sleep(1);
}
