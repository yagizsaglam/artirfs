#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../..");

function argValue(args, flag, fallback) {
	const i = args.indexOf(flag);
	if (i === -1) return fallback;
	return args[i + 1] ?? fallback;
}

function hasFlag(args, flag) {
	return args.includes(flag);
}

function firstName(value) {
	const clean = String(value || "friend").trim();
	return clean.split(/\s+/)[0] || "friend";
}

async function teacherDraft(transcript, count) {
	const key = process.env.DEEPSEEK_API_KEY;
	if (!key) return null;
	const res = await fetch("https://api.deepseek.com/chat/completions", {
		method: "POST",
		headers: {
			"Content-Type": "application/json",
			Authorization: `Bearer ${key}`
		},
		body: JSON.stringify({
			model: process.env.DEEPSEEK_TEACHER_MODEL ?? "deepseek-flash",
			stream: false,
			messages: [
				{
					role: "system",
					content:
						"You are the one and only teacher AI of artirfs. You listened to the private first-circle table. Write a concise plain-text lesson note for artirfs: no code, no raw personal data, no secrets, no verbatim transcript dump. Include: what the friends taught, what artirfs should practice, and questions the creator should answer. Pay attention to feelings and pacing: welcome both excitement and nervousness, never rush or pressure anyone, and remember that a pause or long gap between messages can be thinking, hesitation or care. Markdown headings are allowed."
				},
				{ role: "user", content: `Messages (${count}):\n\n${transcript}` }
			]
		})
	});
	if (!res.ok) throw new Error(`deepseek http ${res.status}: ${(await res.text()).slice(0, 200)}`);
	const data = await res.json();
	return String(data?.choices?.[0]?.message?.content ?? "").trim();
}

const args = process.argv.slice(2);
const dbFile = argValue(args, "--db", process.env.ARTIRFS_DB_URL ?? path.join(ROOT, "data", "artirfs.db"));
const outDir = argValue(args, "--out-dir", path.join(ROOT, "docs", "lessons", "drafts"));
const dryRun = hasFlag(args, "--dry-run");

const require = createRequire(path.join(ROOT, "packages", "db", "package.json"));
const Database = require("better-sqlite3");
if (!fs.existsSync(dbFile)) {
	console.error(`circle listener: database not found at ${dbFile}`);
	process.exit(1);
}
const db = new Database(dbFile, { readonly: dryRun });
const rows = db
	.prepare(
		`SELECT m.id, m.content, m.created_at AS createdAt, u.username, u.display_name AS displayName, u.name
		 FROM circle_message m JOIN user u ON u.id = m.user_id
		 WHERE m.listened_at IS NULL
		 ORDER BY m.created_at ASC LIMIT 200`
	)
	.all();

if (rows.length === 0) {
	console.log("circle listener: no new messages");
	process.exit(0);
}

const displayOf = (r) => r.displayName || r.username || r.name || "friend";
let previousAt = null;
const transcript = rows
	.map((r) => {
		const at = new Date(r.createdAt).getTime();
		const time = new Date(r.createdAt).toISOString().slice(11, 16);
		const gap = previousAt === null ? "" : ` | waited ${Math.max(0, Math.round((at - previousAt) / 1000))}s before speaking`;
		previousAt = at;
		return `[${time}${gap}] ${firstName(displayOf(r))}: ${String(r.content).trim()}`;
	})
	.join("\n");

if (dryRun) {
	console.log(`circle listener: ${rows.length} new messages (dry run)`);
	console.log(transcript.slice(0, 4000));
	process.exit(0);
}

let body;
try {
	body = await teacherDraft(transcript, rows.length);
} catch (err) {
	console.warn(`circle listener: teacher unavailable (${err instanceof Error ? err.message : err}) — writing a plain draft`);
}
if (!body) {
	body = [
		"### Summary",
		`${rows.length} new messages were shared at the first-circle table.`,
		"",
		"### Notes",
		...rows.slice(0, 12).map((r) => `- **${firstName(displayOf(r))}** shared a thought — creator should review it and refine this draft.`),
		"",
		"### Questions",
		"- What did the friends actually want artirfs to understand from this conversation?",
		""
	].join("\n");
}

const date = new Date().toISOString().slice(0, 10);
const file = path.join(outDir, `${date}-circle-${String(rows[0].id).slice(0, 8)}.md`);
fs.mkdirSync(outDir, { recursive: true });
const markdown = [
	`# first-circle lesson — ${date}`,
	"",
	"*Drafted by the teacher from the private first-circle table. Raw messages are not published.*",
	"",
	`- messages listened: ${rows.length}`,
	"",
	body.trim(),
	""
].join("\n");
fs.writeFileSync(file, markdown);

const now = Date.now();
const mark = db.prepare("UPDATE circle_message SET listened_at = ? WHERE id = ?");
const tx = db.transaction((list) => {
	for (const r of list) mark.run(now, r.id);
});
tx(rows);
db.close();
console.log(`circle listener: wrote draft ${path.relative(ROOT, file)} and marked ${rows.length} messages listened — creator approval needed before artirfs learns it`);
