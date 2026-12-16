#!/usr/bin/env node
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { spawn, execFile } from "node:child_process";
import { fileURLToPath } from "node:url";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.ARTIRFS_BOARD_PORT || 8787);
const PAGES_DIR = path.join(DIR, "pages");
const PROJECT_DIR = process.env.ARTIRFS_BOARD_PROJECT || path.join(os.homedir(), "Projects", "artirfs-deepseek");
const SHARED_DIR = fs.existsSync(path.join(PROJECT_DIR, "first website")) ? path.join(PROJECT_DIR, "first website") : DIR;
const OPENCODE = process.env.OPENCODE_BIN || path.join(os.homedir(), ".opencode", "bin", "opencode");
const MIME = {
	".html": "text/html; charset=utf-8",
	".js": "text/javascript; charset=utf-8",
	".css": "text/css; charset=utf-8",
	".json": "application/json; charset=utf-8",
	".md": "text/markdown; charset=utf-8",
	".png": "image/png",
	".svg": "image/svg+xml",
	".txt": "text/plain; charset=utf-8"
};

let capturing = false;
let lastCapture = 0;
let lastCaptureLog = "";
let captureError = "";
let chatCache = { at: 0, data: null };
let resetAt = null;
try {
	const meta = JSON.parse(fs.readFileSync(path.join(DIR, "board-meta.json"), "utf8"));
	if (typeof meta.resetAt === "string") resetAt = meta.resetAt;
} catch {
	/* first run */
}

function sendJson(res, status, body) {
	res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
	res.end(JSON.stringify(body));
}

function readBody(req, maxBytes = 25 * 1024 * 1024) {
	return new Promise((resolve, reject) => {
		const chunks = [];
		let size = 0;
		req.on("data", (chunk) => {
			size += chunk.length;
			if (size > maxBytes) {
				reject(new Error("body too large"));
				req.destroy();
				return;
			}
			chunks.push(chunk);
		});
		req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
		req.on("error", reject);
	});
}

function pageVersions() {
	try {
		const out = {};
		for (const file of fs.readdirSync(PAGES_DIR)) {
			if (!file.endsWith(".png")) continue;
			const st = fs.statSync(path.join(PAGES_DIR, file));
			out[file.slice(0, -4)] = Math.round(st.mtimeMs);
		}
		return out;
	} catch {
		return {};
	}
}

function startCapture(extraArgs = []) {
	if (capturing) return false;
	capturing = true;
	lastCapture = Date.now();
	captureError = "";
	const script = path.join(DIR, "capture.mjs");
	const child = spawn(process.execPath, [script, PAGES_DIR, ...extraArgs], {
		cwd: DIR,
		env: { ...process.env },
		stdio: ["ignore", "pipe", "pipe"]
	});
	let log = "";
	const add = (chunk) => {
		log += chunk.toString();
		if (log.length > 20000) log = log.slice(-20000);
	};
	child.stdout.on("data", add);
	child.stderr.on("data", add);
	child.on("close", (code) => {
		capturing = false;
		lastCapture = Date.now();
		lastCaptureLog = log.slice(-4000);
		if (code !== 0) captureError = log.slice(-1200) || `capture exited ${code}`;
		try {
			fs.writeFileSync(path.join(DIR, "last-capture.log"), log);
		} catch {
			/* ignore */
		}
	});
	child.on("error", (err) => {
		capturing = false;
		captureError = err instanceof Error ? err.message : String(err);
	});
	return true;
}

function redact(text) {
	return String(text)
		.replace(/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g, "[redacted private key]")
		.replace(/\bsk-[A-Za-z0-9_-]{16,}\b/g, "[redacted api key]")
		.replace(/\bre_[A-Za-z0-9_]{16,}\b/g, "[redacted resend key]")
		.replace(/\bwhsec_[A-Za-z0-9]{16,}\b/g, "[redacted webhook secret]")
		.replace(/\b(?:ghp|gho|ghu|ghs)_[A-Za-z0-9]{20,}\b/g, "[redacted github token]")
		.replace(/\bgithub_pat_[A-Za-z0-9_]{20,}\b/g, "[redacted github token]")
		.replace(/\bAKIA[0-9A-Z]{16}\b/g, "[redacted aws key]")
		.replace(/\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g, "[redacted jwt]")
		.replace(/(Authorization:\s*Bearer\s+)[A-Za-z0-9._-]{12,}/gi, "$1[redacted]");
}

function execFileAsync(cmd, args, timeout = 20000, cwd = undefined) {
	return new Promise((resolve, reject) => {
		execFile(cmd, args, { timeout, maxBuffer: 120 * 1024 * 1024, cwd }, (err, stdout, stderr) => {
			if (err) reject(new Error(String(stderr || err.message).slice(0, 500)));
			else resolve(String(stdout));
		});
	});
}

function exportSessionToFile(sessionId) {
	return new Promise((resolve, reject) => {
		const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "artirfs-board-export-"));
		const out = path.join(tmpDir, "session.json");
		const fd = fs.openSync(out, "w");
		const child = spawn(OPENCODE, ["export", sessionId], {
			cwd: PROJECT_DIR,
			stdio: ["ignore", fd, "ignore"]
		});
		const cleanup = () => {
			try { fs.closeSync(fd); } catch {}
			try { fs.rmSync(tmpDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch {}
		};
		child.on("error", (err) => {
			cleanup();
			reject(err);
		});
		child.on("close", (code) => {
			try {
				if (code !== 0) throw new Error(`opencode export exited ${code}`);
				const raw = fs.readFileSync(out, "utf8");
				cleanup();
				resolve(raw);
			} catch (err) {
				cleanup();
				reject(err);
			}
		});
	});
}

async function exportChat() {
	const now = Date.now();
	if (chatCache.data && now - chatCache.at < 2500) return chatCache.data;
	const list = await execFileAsync(OPENCODE, ["session", "list"], 10000, PROJECT_DIR);
	const sessionId = list
		.split("\n")
		.map((line) => line.trim())
		.map((line) => line.match(/^(ses_[A-Za-z0-9]+)\b/))
		.find(Boolean)?.[1];
	if (!sessionId) throw new Error("no opencode session found");
	const raw = await exportSessionToFile(sessionId);
	const session = JSON.parse(raw);
	const messages = [];
	for (const msg of session.messages ?? []) {
		const role = msg.info?.role;
		if (role !== "user" && role !== "assistant") continue;
		const texts = (msg.parts ?? [])
			.filter((p) => p.type === "text" && typeof p.text === "string" && p.text.trim())
			.map((p) => redact(p.text.trim()));
		if (!texts.length) continue;
		messages.push({ role, text: texts.join("\n\n"), time: msg.info?.time?.created ?? null });
	}
	const data = {
		session: {
			id: sessionId,
			title: session.info?.title ?? "current chat",
			updated: session.info?.time?.updated ?? null
		},
		messages,
		exportedAt: new Date().toISOString()
	};
	chatCache = { at: now, data };
	return data;
}

function notesMarkdown(state) {
	const lines = ["# artirfs design board — live notes", "", `saved: ${new Date().toISOString()}`, ""];
	let total = 0;
	for (const [key, anno] of Object.entries(state.annotations ?? {})) {
		const postcards = Array.isArray(anno?.postcards) ? anno.postcards : [];
		const shapes = Array.isArray(anno?.shapes) ? anno.shapes : [];
		if (!postcards.length && !shapes.length) continue;
		total += postcards.length;
		const [page, viewport] = key.split(":");
		lines.push(`## ${page} (${viewport})`, "");
		postcards.forEach((p, index) => {
			lines.push(`### note ${index + 1}: ${p.title || "(no title)"}`, "", p.text || "", "");
			if (typeof p.x === "number" && typeof p.y === "number") {
				lines.push(`position: x=${(p.x * 100).toFixed(1)}% y=${(p.y * 100).toFixed(1)}%`, "");
			}
		});
		if (shapes.length) {
			lines.push(`- drawings: ${shapes.length} shape(s)`, "");
			shapes.forEach((s, index) => {
				if (s.type === "pencil") lines.push(`  ${index + 1}. pencil (${s.points?.length ?? 0} points)`);
				else lines.push(`  ${index + 1}. ${s.type} at ${(s.x1 * 100).toFixed(1)}%,${(s.y1 * 100).toFixed(1)}% → ${(s.x2 * 100).toFixed(1)}%,${(s.y2 * 100).toFixed(1)}%`);
			});
			lines.push("");
		}
	}
	if (!total) lines.push("(no note stickers yet)", "");
	return lines.join("\n");
}

function stateHasContent(state) {
	return Object.values(state?.annotations || {}).some(
		(anno) => (Array.isArray(anno?.postcards) && anno.postcards.length > 0) || (Array.isArray(anno?.shapes) && anno.shapes.length > 0)
	);
}

function readExistingSharedState() {
	try {
		const raw = fs.readFileSync(path.join(SHARED_DIR, "live-board.json"), "utf8");
		return JSON.parse(raw)?.state ?? null;
	} catch {
		return null;
	}
}

function writeSharedState(state, extra = {}) {
	const savedAt = new Date().toISOString();
	const payload = {
		app: "artirfs-design-board",
		version: 1,
		savedAt,
		baseUrl: "https://artirfs.com",
		currentPage: state.currentPage,
		viewport: state.viewport,
		state,
		...extra
	};
	try {
		fs.writeFileSync(path.join(DIR, "live-state.json"), JSON.stringify(payload, null, 2) + "\n");
	} catch {
		/* ignore board dir write */
	}
	try {
		fs.mkdirSync(SHARED_DIR, { recursive: true });
		const existing = path.join(SHARED_DIR, "live-board.json");
		if (fs.existsSync(existing)) {
			try { fs.copyFileSync(existing, path.join(SHARED_DIR, "live-board.prev.json")); } catch {}
		}
		fs.writeFileSync(existing, JSON.stringify(payload, null, 2) + "\n");
		fs.writeFileSync(path.join(SHARED_DIR, "live-notes.md"), notesMarkdown(state));
	} catch {
		/* ignore shared write */
	}
	return payload;
}

async function handleApi(req, res, url) {
	if (req.method === "GET" && url.pathname === "/api/status") {
		return sendJson(res, 200, {
			ok: true,
			capturing,
			lastCapture,
			pageVersions: pageVersions(),
			captureError,
			resetAt,
			sharedDir: SHARED_DIR
		});
	}
	if (req.method === "POST" && url.pathname === "/api/refresh") {
		const body = JSON.parse((await readBody(req).catch(() => "{}")) || "{}");
		const args = [];
		if (typeof body.page === "string" && /^[a-z]+$/.test(body.page)) args.push(`--page=${body.page}`);
		if (body.viewport === "desktop" || body.viewport === "mobile") args.push(`--viewport=${body.viewport}`);
		if (args.length === 0) args.length = 0;
		const started = startCapture(args);
		return sendJson(res, 200, { ok: true, started, busy: !started, capturing });
	}
	if (req.method === "GET" && url.pathname === "/api/chat") {
		try {
			const data = await exportChat();
			return sendJson(res, 200, { ok: true, ...data });
		} catch (err) {
			return sendJson(res, 500, { ok: false, error: err instanceof Error ? err.message : "chat export failed" });
		}
	}
	if (req.method === "POST" && url.pathname === "/api/state") {
		try {
			const body = JSON.parse(await readBody(req));
			if (!body || typeof body !== "object" || !body.state || typeof body.state !== "object") {
				return sendJson(res, 400, { ok: false, error: "missing state" });
			}
			const existing = readExistingSharedState();
			if (body.source === "init" && !stateHasContent(body.state) && stateHasContent(existing)) {
				return sendJson(res, 200, { ok: true, ignored: true, savedAt: new Date().toISOString(), sharedDir: SHARED_DIR });
			}
			const saved = writeSharedState(body.state);
			return sendJson(res, 200, { ok: true, savedAt: saved.savedAt, sharedDir: SHARED_DIR });
		} catch (err) {
			return sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : "bad state" });
		}
	}
	if (req.method === "POST" && url.pathname === "/api/go") {
		try {
			const body = JSON.parse(await readBody(req));
			if (!body || typeof body !== "object" || !body.state || typeof body.state !== "object") {
				return sendJson(res, 400, { ok: false, error: "missing state" });
			}
			const stamp = new Date().toISOString().replace(/[:.]/g, "-");
			const saved = writeSharedState(body.state, { requestedAt: new Date().toISOString(), go: true });
			const payload = { ...saved, requestedAt: new Date().toISOString() };
			try {
				fs.writeFileSync(path.join(SHARED_DIR, "live-go.json"), JSON.stringify(payload, null, 2) + "\n");
				const revisions = path.join(SHARED_DIR, "revisions");
				fs.mkdirSync(revisions, { recursive: true });
				fs.writeFileSync(path.join(revisions, `${stamp}.json`), JSON.stringify(payload, null, 2) + "\n");
			} catch {
				/* ignore */
			}
			return sendJson(res, 200, { ok: true, savedAt: saved.savedAt, requestedAt: payload.requestedAt });
		} catch (err) {
			return sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : "bad go request" });
		}
	}
	if (req.method === "POST" && url.pathname === "/api/reset") {
		const cleared = {
			version: 1,
			currentPage: "home",
			viewport: "desktop",
			zoom: null,
			annotations: {}
		};
		resetAt = new Date().toISOString();
		try { fs.writeFileSync(path.join(DIR, "board-meta.json"), JSON.stringify({ resetAt }, null, 2) + "\n"); } catch {}
		const saved = writeSharedState(cleared, { resetAt, cleared: true, source: "reset" });
		return sendJson(res, 200, { ok: true, resetAt, savedAt: saved.savedAt, sharedDir: SHARED_DIR });
	}
	if (req.method === "GET" && url.pathname === "/api/state") {
		for (const file of [path.join(DIR, "live-state.json"), path.join(SHARED_DIR, "live-board.json")]) {
			try {
				const raw = fs.readFileSync(file, "utf8");
				res.writeHead(200, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
				return res.end(raw);
			} catch {
				/* try next */
			}
		}
		return sendJson(res, 404, { ok: false, error: "no saved state yet" });
	}
	return sendJson(res, 404, { ok: false, error: "not found" });
}

const server = http.createServer(async (req, res) => {
	const url = new URL(req.url ?? "/", `http://127.0.0.1:${PORT}`);
	try {
		if (url.pathname.startsWith("/api/")) {
			await handleApi(req, res, url);
			return;
		}
		if (req.method !== "GET" && req.method !== "HEAD") {
			res.writeHead(405);
			res.end("method not allowed");
			return;
		}
		let rel = decodeURIComponent(url.pathname);
		if (rel === "/") rel = "/index.html";
		const file = path.resolve(DIR, "." + rel);
		if (!file.startsWith(DIR + path.sep) && file !== path.join(DIR, "index.html")) {
			res.writeHead(403);
			res.end("forbidden");
			return;
		}
		if (!fs.existsSync(file) || !fs.statSync(file).isFile()) {
			res.writeHead(404);
			res.end("not found");
			return;
		}
		const ext = path.extname(file).toLowerCase();
		res.writeHead(200, {
			"content-type": MIME[ext] ?? "application/octet-stream",
			"cache-control": ext === ".png" ? "no-store" : "no-cache"
		});
		if (req.method === "HEAD") return res.end();
		fs.createReadStream(file).pipe(res);
	} catch (err) {
		console.error("[board]", err);
		if (!res.headersSent) sendJson(res, 500, { ok: false, error: "server error" });
		else res.end();
	}
});

server.listen(PORT, "127.0.0.1", () => {
	console.log(`artirfs design board on http://127.0.0.1:${PORT}/ · shared=${SHARED_DIR}`);
	if (process.argv.includes("--refresh") || process.env.ARTIRFS_BOARD_AUTO_REFRESH === "1") {
		console.log("capturing newest live screenshots…");
		startCapture();
	}
});
