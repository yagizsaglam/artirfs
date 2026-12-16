type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();
let lastSweep = Date.now();

export interface RateLimitResult {
	ok: boolean;
	remaining: number;
	retryAfterSec: number;
}

export function checkRateLimit(key: string, limit: number, windowMs: number): RateLimitResult {
	const now = Date.now();
	if (now - lastSweep > 60_000) {
		for (const [k, b] of buckets) {
			if (b.resetAt <= now) buckets.delete(k);
		}
		lastSweep = now;
	}
	let bucket = buckets.get(key);
	if (!bucket || bucket.resetAt <= now) {
		bucket = { count: 0, resetAt: now + windowMs };
		buckets.set(key, bucket);
	}
	bucket.count++;
	const retryAfterSec = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
	if (bucket.count > limit) return { ok: false, remaining: 0, retryAfterSec };
	return { ok: true, remaining: Math.max(0, limit - bucket.count), retryAfterSec };
}

export function rateLimitKey(scope: string, id: string | null | undefined): string {
	return `${scope}:${id ?? "anon"}`;
}
