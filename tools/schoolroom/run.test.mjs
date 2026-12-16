import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import http from "node:http";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const RUN = path.join(HERE, "run.mjs");

function run(args, env) {
	return new Promise((resolve, reject) => {
		const child = spawn(process.execPath, [RUN, ...args], {
			env: { ...process.env, ...env },
			stdio: ["ignore", "pipe", "pipe"]
		});
		let out = "", err = "";
		child.stdout.on("data", (d) => (out += d));
		child.stderr.on("data", (d) => (err += d));
		child.on("close", (code) => (code === 0 ? resolve({ out, err }) : reject(new Error(`exit ${code}: ${out}\n${err}`))));
	});
}

test("exam run uses deepseek-flash, supports mock providers, lessons and resume", async () => {
	const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "artirfs-schoolroom-test-"));
	const examFile = path.join(tmp, "exam.json");
	const outDir = path.join(tmp, "out");
	fs.writeFileSync(
		examFile,
		JSON.stringify({
			version: 1,
			cases: [
				{ id: "one", category: "test", prompt: "say one", rubric: ["plain"] },
				{ id: "two", category: "test", prompt: "say two", rubric: ["kind"] }
			]
		})
	);
	let deepseekCalls = 0;
	let ollamaCalls = 0;
	let sawLessons = false;
	let sawModel = "";
	const server = http.createServer((req, res) => {
		let body = "";
		req.on("data", (c) => (body += c));
		req.on("end", () => {
			const parsed = JSON.parse(body);
			if (req.url === "/chat/completions") {
				deepseekCalls++;
				sawModel = parsed.model;
				res.writeHead(200, { "Content-Type": "application/json" });
				res.end(JSON.stringify({ choices: [{ message: { content: "teacher answer" } }] }));
				return;
			}
			if (req.url === "/api/chat") {
				ollamaCalls++;
				if (String(parsed.messages?.[0]?.content ?? "").includes("approved human lessons")) sawLessons = true;
				res.writeHead(200, { "Content-Type": "application/json" });
				res.end(JSON.stringify({ message: { content: "artirfs answer" } }));
				return;
			}
			res.writeHead(404);
			res.end();
		});
	});
	await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
	const port = server.address().port;
	const base = `http://127.0.0.1:${port}`;
	const env = {
		DEEPSEEK_API_KEY: "test-key",
		DEEPSEEK_API_BASE: base,
		OLLAMA_URL: base,
		OLLAMA_MODEL: "qwen3:14b"
	};
	try {
		await run(["exam", "--exam", examFile, "--out", outDir, "--providers", "deepseek", "--resume"], env);
		assert.equal(deepseekCalls, 2);
		assert.equal(sawModel, "deepseek-flash");
		assert.ok(fs.existsSync(path.join(outDir, "responses.json")));
		assert.ok(!fs.existsSync(path.join(outDir, "blind.md")));
		await run(["exam", "--exam", examFile, "--out", outDir, "--providers", "deepseek,ollama", "--lessons", "--resume"], env);
		assert.equal(deepseekCalls, 2, "cached deepseek answers were reused");
		assert.equal(ollamaCalls, 2);
		assert.ok(sawLessons, "approved lessons were injected");
		const answers = JSON.parse(fs.readFileSync(path.join(outDir, "answers.json"), "utf8"));
		assert.equal(answers.lessonsIncluded, true);
		assert.equal(answers.cases.length, 2);
		assert.ok(fs.existsSync(path.join(outDir, "blind.md")));
		assert.ok(fs.existsSync(path.join(outDir, "key.json")));
	} finally {
		server.close();
		fs.rmSync(tmp, { recursive: true, force: true });
	}
});
