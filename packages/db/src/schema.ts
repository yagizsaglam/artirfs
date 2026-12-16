import { sqliteTable, text, integer, real } from "drizzle-orm/sqlite-core";

export const user = sqliteTable("user", {
	id: text("id").primaryKey(),
	name: text("name").notNull(),
	email: text("email").notNull().unique(),
	emailVerified: integer("email_verified", { mode: "boolean" }).notNull(),
	image: text("image"),
	username: text("username").unique(),
	displayName: text("display_name"),
	role: text("role").notNull().default("user"),
	invitedBy: text("invited_by"),
	twoFactorEnabled: integer("two_factor_enabled", { mode: "boolean" }).notNull().default(false),
	trustPoints: integer("trust_points").notNull().default(0),
	createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
	updatedAt: integer("updated_at", { mode: "timestamp" }).notNull()
});

export const session = sqliteTable("session", {
	id: text("id").primaryKey(),
	expiresAt: integer("expires_at", { mode: "timestamp" }).notNull(),
	token: text("token").notNull().unique(),
	createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
	updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
	ipAddress: text("ip_address"),
	userAgent: text("user_agent"),
	userId: text("user_id")
		.notNull()
		.references(() => user.id, { onDelete: "cascade" })
});

export const account = sqliteTable("account", {
	id: text("id").primaryKey(),
	accountId: text("account_id").notNull(),
	providerId: text("provider_id").notNull(),
	userId: text("user_id")
		.notNull()
		.references(() => user.id, { onDelete: "cascade" }),
	accessToken: text("access_token"),
	refreshToken: text("refresh_token"),
	idToken: text("id_token"),
	accessTokenExpiresAt: integer("access_token_expires_at", { mode: "timestamp" }),
	refreshTokenExpiresAt: integer("refresh_token_expires_at", { mode: "timestamp" }),
	scope: text("scope"),
	password: text("password"),
	createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
	updatedAt: integer("updated_at", { mode: "timestamp" }).notNull()
});

export const verification = sqliteTable("verification", {
	id: text("id").primaryKey(),
	identifier: text("identifier").notNull(),
	value: text("value").notNull(),
	expiresAt: integer("expires_at", { mode: "timestamp" }).notNull(),
	createdAt: integer("created_at", { mode: "timestamp" }),
	updatedAt: integer("updated_at", { mode: "timestamp" })
});

export const twoFactor = sqliteTable("two_factor", {
	id: text("id").primaryKey(),
	secret: text("secret").notNull(),
	backupCodes: text("backup_codes").notNull(),
	userId: text("user_id")
		.notNull()
		.references(() => user.id, { onDelete: "cascade" }),
	verified: integer("verified", { mode: "boolean" }).notNull().default(true),
	failedVerificationCount: integer("failed_verification_count").notNull().default(0),
	lockedUntil: integer("locked_until", { mode: "timestamp" })
});

export const vault = sqliteTable("vault", {
	id: text("id").primaryKey(),
	userId: text("user_id")
		.notNull()
		.unique()
		.references(() => user.id, { onDelete: "cascade" }),
	wrappedKey: text("wrapped_key").notNull(),
	salt: text("salt").notNull(),
	createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
	updatedAt: integer("updated_at", { mode: "timestamp" }).notNull()
});

export const vaultEntry = sqliteTable("vault_entry", {
	id: text("id").primaryKey(),
	vaultId: text("vault_id")
		.notNull()
		.references(() => vault.id, { onDelete: "cascade" }),
	ciphertext: text("ciphertext").notNull(),
	createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
	updatedAt: integer("updated_at", { mode: "timestamp" }).notNull()
});

export const invite = sqliteTable("invite", {
	id: text("id").primaryKey(),
	email: text("email").notNull().unique(),
	code: text("code").notNull().unique(),
	usedBy: text("used_by").references(() => user.id),
	createdBy: text("created_by").notNull().references(() => user.id),
	createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
	expiresAt: integer("expires_at", { mode: "timestamp" }).notNull()
});

export const artifact = sqliteTable("artifact", {
	id: text("id").primaryKey(),
	sha256: text("sha256").notNull().unique(),
	kind: text("kind").notNull(),
	mime: text("mime").notNull(),
	size: integer("size").notNull(),
	uploaderId: text("uploader_id")
		.notNull()
		.references(() => user.id, { onDelete: "cascade" }),
	claimedOrigin: text("claimed_origin").notNull().default("unknown"),
	ledgerSeq: integer("ledger_seq").notNull(),
	createdAt: integer("created_at", { mode: "timestamp" }).notNull()
});

export const artifactVerdict = sqliteTable("artifact_verdict", {
	id: text("id").primaryKey(),
	artifactId: text("artifact_id")
		.notNull()
		.references(() => artifact.id, { onDelete: "cascade" }),
	detector: text("detector").notNull(),
	aiScore: real("ai_score"),
	modelGuess: text("model_guess"),
	evidence: text("evidence"),
	createdAt: integer("created_at", { mode: "timestamp" }).notNull()
});

export const idea = sqliteTable("idea", {
	id: text("id").primaryKey(),
	userId: text("user_id")
		.notNull()
		.references(() => user.id, { onDelete: "cascade" }),
	message: text("message").notNull(),
	createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
	reviewedAt: integer("reviewed_at", { mode: "timestamp" })
});

export const chatKey = sqliteTable("chat_key", {
	id: text("id").primaryKey(),
	userId: text("user_id")
		.notNull()
		.unique()
		.references(() => user.id, { onDelete: "cascade" }),
	wrappedKey: text("wrapped_key").notNull(),
	salt: text("salt").notNull(),
	createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
	updatedAt: integer("updated_at", { mode: "timestamp" }).notNull()
});

export const chatState = sqliteTable("chat_state", {
	id: text("id").primaryKey(),
	userId: text("user_id")
		.notNull()
		.unique()
		.references(() => user.id, { onDelete: "cascade" }),
	ciphertext: text("ciphertext").notNull(),
	updatedAt: integer("updated_at", { mode: "timestamp" }).notNull()
});

export const circleMessage = sqliteTable("circle_message", {
	id: text("id").primaryKey(),
	room: text("room").notNull().default("first-circle"),
	userId: text("user_id")
		.notNull()
		.references(() => user.id, { onDelete: "cascade" }),
	content: text("content").notNull(),
	listenedAt: integer("listened_at", { mode: "timestamp" }),
	createdAt: integer("created_at", { mode: "timestamp" }).notNull()
});

export const nodeJob = sqliteTable("node_job", {
	id: text("id").primaryKey(),
	kind: text("kind").notNull(),
	payload: text("payload").notNull(),
	status: text("status").notNull().default("pending"),
	claimedBy: text("claimed_by"),
	claimedAt: integer("claimed_at", { mode: "timestamp" }),
	result: text("result"),
	signature: text("signature"),
	createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
	updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
	completedAt: integer("completed_at", { mode: "timestamp" })
});

export const securityEvent = sqliteTable("security_event", {
	id: text("id").primaryKey(),
	type: text("type").notNull(),
	severity: text("severity").notNull().default("low"),
	userId: text("user_id"),
	ip: text("ip"),
	path: text("path"),
	detail: text("detail"),
	createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
	notifiedAt: integer("notified_at", { mode: "timestamp" })
});

export const siteDesign = sqliteTable("site_design", {
	id: text("id").primaryKey(),
	version: integer("version").notNull().default(1),
	spec: text("spec").notNull(),
	updatedBy: text("updated_by").notNull().default("artirfs"),
	reason: text("reason"),
	createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
	updatedAt: integer("updated_at", { mode: "timestamp" }).notNull()
});

export const userDesign = sqliteTable("user_design", {
	id: text("id").primaryKey(),
	userId: text("user_id")
		.notNull()
		.unique()
		.references(() => user.id, { onDelete: "cascade" }),
	state: text("state").notNull(),
	updatedAt: integer("updated_at", { mode: "timestamp" }).notNull()
});
