#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { sha256Hex, signText } from "../../packages/ledger/src/core.js";

function argValue(args, flag, fallback) {
	const i = args.indexOf(flag);
	if (i === -1) return fallback;
	return args[i + 1] ?? fallback;
}

function hasFlag(args, flag) {
	return args.includes(flag);
}

function usage() {
	console.error(`usage: worker.mjs --coordinator <url> --name <node> --key <keys/node.key> [--once] [--interval ms]
       worker.mjs --coordinator <url> --mirror-blob <sha256> --blob-dir <dir>`);
}

const args = process.argv.slice(2);
if (args.length === 0 || hasFlag(args, "--help")) {
	usage();
	process.exit(args.length === 0 ? 1 : 0);
}

const coordinator = String(argValue(args, "--coordinator", process.env.ARTIRFS_COORDINATOR_URL ?? "https://artirfs.com")).replace(/\/+$/, "");
const nodeName = argValue(args, "--name", process.env.ARTIRFS_NODE_NAME);
const keyPath = argValue(args, "--key", process.env.ARTIRFS_NODE_KEY ?? "keys/node.key");
const mirrorSha = argValue(args, "--mirror-blob", undefined);
const blobDir = argValue(args, "--blob-dir", process.env.ARTIRFS_ARTIFACTS_DIR ?? "data/artifacts");
const once = hasFlag(args, "--once");
const interval = Number(argValue(args, "--interval", "5000"));

if (mirrorSha) {
	const res = await fetch(`${coordinator}/api/blobs/${mirrorSha}`, { signal: AbortSignal.timeout(30_000) });
	if (!res.ok) {
		console.error(`worker: blob fetch failed: http ${res.status}`);
		process.exit(1);
	}
	const bytes = Buffer.from(await res.arrayBuffer());
	const got = crypto.createHash("sha256").update(bytes).digest("hex");
	if (got !== mirrorSha) {
		console.error(`worker: blob hash mismatch: got ${got}`);
		process.exit(1);
	}
	fs.mkdirSync(blobDir, { recursive: true });
	const out = path.join(blobDir, `${mirrorSha}.bin`);
	fs.writeFileSync(out, bytes);
	console.log(`worker: mirrored blob ${mirrorSha.slice(0, 12)}… to ${out} (${bytes.length} bytes)`);
	process.exit(0);
}

if (!nodeName) {
	console.error("worker: --name (or ARTIRFS_NODE_NAME) is required");
	process.exit(1);
}

if (!fs.existsSync(keyPath)) {
	console.error(`worker: node key not found at ${keyPath}`);
	process.exit(1);
}
const secret = fs.readFileSync(keyPath, "utf8").trim();

async function authHeaders(message) {
	const timestamp = String(Date.now());
	const sig = await signText(message.replace("$TIME", timestamp), secret);
	return {
		"x-artirfs-node": nodeName,
		"x-artirfs-time": timestamp,
		"x-artirfs-sig": sig.sig
	};
}

async function ollama(payload) {
	const url = (process.env.OLLAMA_URL ?? "http://localhost:11434").replace(/\/+$/, "");
	const model = process.env.OLLAMA_MODEL ?? "qwen3:14b";
	const res = await fetch(`${url}/api/chat`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({
			model,
			stream: false,
			think: false,
			messages: [
				{
					role: "system",
					content:
						payload.system ??
						"You are artirfs, an open self-hosted AI at Level 0. Answer in plain words only. No code, no commands, no markup, no hidden reasoning."
				},
				{ role: "user", content: String(payload.prompt ?? payload.text ?? "") }
			],
			options: { temperature: 0.2, num_predict: payload.numPredict ?? 600 }
		}),
		signal: AbortSignal.timeout(Number(payload.timeoutMs ?? 240_000))
	});
	if (!res.ok) throw new Error(`ollama http ${res.status}`);
	const data = await res.json();
	return String(data?.message?.content ?? "");
}

async function runJob(job) {
	const payload = job.payload && typeof job.payload === "object" ? job.payload : {};
	switch (job.kind) {
		case "ping":
			return JSON.stringify({ ok: true, node: nodeName, time: new Date().toISOString() });
		case "echo":
			return String(payload.text ?? "");
		case "hash":
			return sha256Hex(String(payload.text ?? ""));
		case "detector.judge":
		case "mind.reflect":
			return await ollama(payload);
		default:
			throw new Error(`unsupported job kind: ${job.kind}`);
	}
}

async function claimOnce() {
	const headers = await authHeaders(`artirfs-node-claim:${nodeName}:$TIME`);
	const res = await fetch(`${coordinator}/api/nodes/jobs/claim`, {
		method: "POST",
		headers: { ...headers, "Content-Type": "application/json" },
		body: "{}",
		signal: AbortSignal.timeout(20_000)
	});
	if (!res.ok) throw new Error(`claim http ${res.status}: ${(await res.text()).slice(0, 200)}`);
	const data = await res.json();
	const job = data?.job;
	if (!job) {
		console.log("worker: no pending jobs");
		return false;
	}
	console.log(`worker: claimed ${job.kind} job ${job.id}`);
	try {
		const result = await runJob(job);
		if (result.length > 2_000_000) throw new Error("result too large");
		const headers2 = await authHeaders(`artirfs-node-result:${nodeName}:${job.id}:${sha256Hex(result)}:$TIME`);
		const res2 = await fetch(`${coordinator}/api/nodes/jobs/${job.id}/result`, {
			method: "POST",
			headers: { ...headers2, "Content-Type": "application/json" },
			body: JSON.stringify({ result }),
			signal: AbortSignal.timeout(20_000)
		});
		if (!res2.ok) throw new Error(`result http ${res2.status}: ${(await res2.text()).slice(0, 200)}`);
		console.log(`worker: completed job ${job.id} (${result.length} chars)`);
	} catch (err) {
		console.error(`worker: job ${job.id} failed: ${err instanceof Error ? err.message : err}`);
	}
	return true;
}

async function main() {
	if (once) {
		await claimOnce();
		return;
	}
	console.log(`worker: ${nodeName} polling ${coordinator} every ${interval}ms`);
	for (;;) {
		try {
			await claimOnce();
		} catch (err) {
			console.error(`worker: claim failed: ${err instanceof Error ? err.message : err}`);
		}
		await new Promise((r) => setTimeout(r, interval));
	}
}

await main();
