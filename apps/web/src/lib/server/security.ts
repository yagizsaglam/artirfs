import { randomBytes } from "node:crypto";
import { and, eq, gte, isNotNull } from "drizzle-orm";
import { getDb, schema } from "@artirfs/db";

export type SecuritySeverity = "low" | "medium" | "high";

export interface SecurityEventInput {
	type: string;
	severity?: SecuritySeverity;
	userId?: string | null;
	headers?: Headers;
	ip?: string | null;
	path?: string | null;
	detail?: string | null;
}

export function clientIp(headers?: Headers | null): string | null {
	if (!headers) return null;
	return (
		headers.get("cf-connecting-ip") ??
		headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
		headers.get("x-real-ip") ??
		null
	);
}

async function alertCreator(event: {
	type: string;
	severity: string;
	userId: string | null;
	ip: string | null;
	path: string | null;
	detail: string | null;
	time: Date;
}): Promise<boolean> {
	const key = process.env.RESEND_API_KEY;
	const to = process.env.ARTIRFS_ALERT_EMAIL ?? "yagiz@artirfs.com";
	const text = [
		`artirfs security trigger`,
		`type: ${event.type}`,
		`severity: ${event.severity}`,
		`time: ${event.time.toISOString()}`,
		`path: ${event.path ?? "-"}`,
		`user: ${event.userId ?? "-"}`,
		`ip: ${event.ip ?? "-"}`,
		`detail: ${event.detail ?? "-"}`,
		"",
		"This alert contains metadata only — no chat messages, API keys, or secrets."
	].join("\n");
	if (!key) {
		console.warn(`[security] ${event.severity} ${event.type} path=${event.path ?? "-"} user=${event.userId ?? "-"} ip=${event.ip ?? "-"}`);
		return false;
	}
	try {
		const res = await fetch("https://api.resend.com/emails", {
			method: "POST",
			headers: {
				Authorization: `Bearer ${key}`,
				"Content-Type": "application/json"
			},
			body: JSON.stringify({
				from: "artirfs security <no-reply@artirfs.com>",
				to,
				subject: `[artirfs security] ${event.severity} · ${event.type}`,
				text
			}),
			signal: AbortSignal.timeout(15_000)
		});
		if (!res.ok) {
			console.error(`[security] alert email failed http ${res.status}`);
			return false;
		}
		return true;
	} catch (err) {
		console.error(`[security] alert email error: ${err instanceof Error ? err.message : err}`);
		return false;
	}
}

export async function logSecurityEvent(input: SecurityEventInput): Promise<string | null> {
	try {
		const db = getDb();
		const now = new Date();
		const severity = input.severity ?? "low";
		const type = input.type.slice(0, 80);
		const detail = input.detail ? input.detail.slice(0, 500) : null;
		const ip = input.ip ?? clientIp(input.headers);
		const id = randomBytes(10).toString("hex");
		await db.insert(schema.securityEvent).values({
			id,
			type,
			severity,
			userId: input.userId ?? null,
			ip,
			path: input.path ?? null,
			detail,
			createdAt: now
		});

		const dedupeMinutes = severity === "low" ? 10 : 2;
		const since = new Date(Date.now() - dedupeMinutes * 60_000);
		const recentAlerted = await db.query.securityEvent.findFirst({
			where: and(
				eq(schema.securityEvent.type, type),
				gte(schema.securityEvent.createdAt, since),
				isNotNull(schema.securityEvent.notifiedAt)
			)
		});
		if (recentAlerted) return id;

		const sent = await alertCreator({
			type,
			severity,
			userId: input.userId ?? null,
			ip,
			path: input.path ?? null,
			detail,
			time: now
		});
		if (sent) {
			await db
				.update(schema.securityEvent)
				.set({ notifiedAt: new Date() })
				.where(eq(schema.securityEvent.id, id));
		}
		return id;
	} catch (err) {
		console.error(`[security] failed to record event: ${err instanceof Error ? err.message : err}`);
		return null;
	}
}

export function isFirstCircle(): boolean {
	return process.env.ARTIRFS_FIRST_CIRCLE === "1";
}
