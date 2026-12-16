#!/usr/bin/env node
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import net from "node:net";
import crypto from "node:crypto";
import { execFileSync, spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../..");
const LEDGER_CLI = path.join(ROOT, "packages", "ledger", "src", "cli.js");
const WORKER = path.join(ROOT, "tools", "node", "worker.mjs");
const WEB_BUILD = path.join(ROOT, "apps", "web", "build", "index.js");

function log(step, message) {
	console.log(`[two-node] ${step}: ${message}`);
}

function run(file, args, cwd, env = {}) {
	return execFileSync(file, args, {
		cwd,
		env: { ...process.env, ...env },
		encoding: "utf8",
		stdio: ["ignore", "pipe", "pipe"]
	}).trim();
}

function freePort() {
	return new Promise((resolve, reject) => {
		const srv = net.createServer();
		srv.on("error", reject);
		srv.listen(0, "127.0.0.1", () => {
			const port = srv.address().port;
			srv.close(() => resolve(port));
		});
	});
}

async function waitFor(url, timeoutMs = 30_000) {
	const started = Date.now();
	while (Date.now() - started < timeoutMs) {
		try {
			const res = await fetch(url, { signal: AbortSignal.timeout(1000) });
			if (res.ok) return;
		} catch {
			/* not up yet */
		}
		await new Promise((r) => setTimeout(r, 250));
	}
	throw new Error(`server did not become ready at ${url}`);
}

function writeWorkspace(dir) {
	fs.mkdirSync(path.join(dir, "docs", "witness"), { recursive: true });
	fs.writeFileSync(path.join(dir, "pnpm-workspace.yaml"), "packages:\n");
}

async function main() {
	if (!fs.existsSync(WEB_BUILD)) {
		throw new Error("web build missing — run: pnpm --filter web build");
	}
	const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "artirfs-two-node-"));
	const primary = path.join(tmp, "primary");
	const donor = path.join(tmp, "donor");
	const dbFile = path.join(tmp, "artirfs.db");
	const artifacts = path.join(tmp, "artifacts");
	const donorBlobs = path.join(tmp, "donor-artifacts");
	writeWorkspace(primary);
	writeWorkspace(donor);
	fs.mkdirSync(artifacts, { recursive: true });

	let server;
	try {
		const ledger = (args, cwd = primary) => run(process.execPath, [LEDGER_CLI, ...args], cwd);
		ledger(["keygen", "main"]);
		ledger(["keygen", "donor"], donor);
		const mainPub = ledger(["key-public", "--key", "keys/main.key"]);
		const donorPub = ledger(["key-public", "--key", "keys/donor.key"], donor);
		ledger(["init", "--key", "keys/main.key"]);
		ledger([
			"node-register",
			"--name",
			"main",
			"--url",
			"http://127.0.0.1",
			"--capabilities",
			"mirror,storage,compute",
			"--key",
			"keys/main.key"
		]);
		ledger([
			"node-register",
			"--name",
			"donor",
			"--url",
			"http://127.0.0.1",
			"--public-key",
			donorPub,
			"--capabilities",
			"mirror,storage,compute",
			"--key",
			"keys/main.key"
		]);
		const trust = { threshold: 1, keys: [mainPub, donorPub] };
		fs.writeFileSync(path.join(primary, "docs", "witness", "trust.json"), JSON.stringify(trust, null, 2));
		fs.writeFileSync(path.join(donor, "docs", "witness", "trust.json"), JSON.stringify(trust, null, 2));
		log("ledger", "primary + donor node registered with capabilities");

		run("pnpm", ["--filter", "@artirfs/db", "db:migrate"], ROOT, { ARTIRFS_DB_URL: dbFile });
		log("db", "temp database migrated");

		const port = await freePort();
		const base = `http://127.0.0.1:${port}`;
		const adminKey = "local-test-admin";
		server = spawn(process.execPath, ["build/index.js"], {
			cwd: path.join(ROOT, "apps", "web"),
			env: {
				...process.env,
				PORT: String(port),
				HOST: "127.0.0.1",
				BETTER_AUTH_SECRET: "two-node-test-secret-value-1234567890",
				BETTER_AUTH_URL: base,
				ARTIRFS_DB_URL: dbFile,
				ARTIRFS_DOCS_DIR: path.join(primary, "docs", "witness"),
				ARTIRFS_ARTIFACTS_DIR: artifacts,
				ARTIRFS_NODE_ADMIN_KEY: adminKey,
				ARTIRFS_NODE_NAME: "main"
			},
			stdio: ["ignore", "pipe", "pipe"]
		});
		let serverLog = "";
		server.stdout.on("data", (d) => (serverLog += d));
		server.stderr.on("data", (d) => (serverLog += d));
		await waitFor(`${base}/healthz`);
		log("server", `primary web node ready at ${base}`);

		// Node registry API sees both nodes with capabilities.
		const nodesRes = await fetch(`${base}/api/nodes`);
		const nodes = await nodesRes.json();
		if (!nodes.nodes.some((n) => n.name === "donor" && n.capabilities.includes("compute"))) {
			throw new Error("donor node missing from /api/nodes");
		}
		log("nodes", `/api/nodes lists ${nodes.nodes.length} nodes with capabilities`);

		// Content-addressed blob mirror by donor.
		const blobBytes = Buffer.from("artirfs donor blob test\n");
		const blobSha = crypto.createHash("sha256").update(blobBytes).digest("hex");
		fs.writeFileSync(path.join(artifacts, `${blobSha}.bin`), blobBytes);
		const blobRes = await fetch(`${base}/api/blobs/${blobSha}`);
		if (!blobRes.ok) throw new Error(`blob endpoint http ${blobRes.status}`);
		const fetched = Buffer.from(await blobRes.arrayBuffer());
		if (!fetched.equals(blobBytes)) throw new Error("blob content mismatch");
		run(
			process.execPath,
			[WORKER, "--coordinator", base, "--mirror-blob", blobSha, "--blob-dir", donorBlobs],
			ROOT
		);
		const mirrored = fs.readFileSync(path.join(donorBlobs, `${blobSha}.bin`));
		if (!mirrored.equals(blobBytes)) throw new Error("donor mirrored blob mismatch");
		log("storage", `donor mirrored blob ${blobSha.slice(0, 12)}… by sha256`);

		// Donated compute: create job, donor worker claims, computes and signs result.
		const jobRes = await fetch(`${base}/api/nodes/jobs`, {
			method: "POST",
			headers: { "Content-Type": "application/json", "x-artirfs-admin-key": adminKey },
			body: JSON.stringify({ kind: "echo", payload: { text: "hello from the coordinator" } })
		});
		if (!jobRes.ok) throw new Error(`job create http ${jobRes.status}: ${await jobRes.text()}`);
		const job = await jobRes.json();
		const workerOut = run(
			process.execPath,
			[WORKER, "--coordinator", base, "--name", "donor", "--key", path.join(donor, "keys", "donor.key"), "--once"],
			ROOT
		);
		log("compute", workerOut.split("\n").join(" | "));
		const doneRes = await fetch(`${base}/api/nodes/jobs/${job.id}`, {
			headers: { "x-artirfs-admin-key": adminKey }
		});
		const done = await doneRes.json();
		if (done.status !== "done" || done.claimedBy !== "donor" || done.result !== "hello from the coordinator") {
			throw new Error(`job not completed correctly: ${JSON.stringify(done)}`);
		}
		if (!done.signature) throw new Error("job result is missing node signature");
		log("compute", `job ${job.id} completed by donor with signed result`);

		// Negative security: unregistered node cannot claim work.
		const badClaim = await fetch(`${base}/api/nodes/jobs/claim`, {
			method: "POST",
			headers: {
				"Content-Type": "application/json",
				"x-artirfs-node": "outsider",
				"x-artirfs-time": String(Date.now()),
				"x-artirfs-sig": "bad"
			},
			body: "{}"
		});
		if (badClaim.status !== 403 && badClaim.status !== 401) {
			throw new Error(`unregistered node was not rejected (http ${badClaim.status})`);
		}
		log("security", `unregistered donor rejected with http ${badClaim.status}`);

		// Ledger mirror: donor syncs the primary ledger from /ledger.json.
		const donorLedgerOut = run(
			process.execPath,
			[LEDGER_CLI, "sync", "--peers", base],
			donor
		);
		const primaryLedger = JSON.parse(fs.readFileSync(path.join(primary, "docs", "witness", "ledger.json"), "utf8"));
		const donorLedger = JSON.parse(fs.readFileSync(path.join(donor, "docs", "witness", "ledger.json"), "utf8"));
		if (donorLedger.length !== primaryLedger.length) {
			throw new Error(`donor ledger length ${donorLedger.length} != primary ${primaryLedger.length}`);
		}
		const verify = run(process.execPath, [LEDGER_CLI, "verify"], donor);
		log("ledger", `donor synced ${donorLedger.length} entries — ${verify}`);

		// Public pages, config, auth guards and security-report smoke check.
		for (const route of ["/chat", "/circle", "/auth"]) {
			const pageRes = await fetch(`${base}${route}`);
			if (!pageRes.ok) throw new Error(`page ${route} returned http ${pageRes.status}`);
		}
		const config = await (await fetch(`${base}/api/config`)).json();
		if (config.teacherModel !== "deepseek-flash") throw new Error("teacher model is not locked in config");
		const profileUnauth = await fetch(`${base}/api/profile`);
		if (profileUnauth.status !== 401) throw new Error(`/api/profile should be 401 without session, got ${profileUnauth.status}`);
		const circleUnauth = await fetch(`${base}/api/circle/messages`);
		if (circleUnauth.status !== 401) throw new Error(`/api/circle/messages should be 401 without session, got ${circleUnauth.status}`);
		const reportRes = await fetch(`${base}/api/security/report`, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ type: "paste_blocked", path: "/chat" })
		});
		if (!reportRes.ok) throw new Error(`security report failed http ${reportRes.status}`);
		const eventsUnauth = await fetch(`${base}/api/security/events`);
		if (eventsUnauth.status !== 403) throw new Error(`/api/security/events should reject anonymous, got ${eventsUnauth.status}`);
		const eventsRes = await fetch(`${base}/api/security/events`, {
			headers: { "x-artirfs-admin-key": adminKey }
		});
		const events = await eventsRes.json();
		if (!events.events?.some((e) => e.type === "paste_blocked")) {
			throw new Error("security event was not recorded");
		}
		log("pages", "chat, circle, auth render; config locked; profile/circle APIs reject anonymous; security report recorded and teacher-only events work");

		log("PASS", "local two-node test passed (register, capabilities, blob mirror, signed compute job, security reject, ledger sync, pages)");
		console.log(`[two-node] logs: ${donorLedgerOut.replace(/\n/g, " | ")}`);
	} catch (err) {
		console.error(`[two-node] FAIL: ${err instanceof Error ? err.message : err}`);
		if (server && serverLog) {
			console.error("[two-node] server log tail:\n" + serverLog.split("\n").slice(-25).join("\n"));
		}
		process.exitCode = 1;
	} finally {
		if (server) server.kill("SIGTERM");
		fs.rmSync(tmp, { recursive: true, force: true });
	}
}

await main();
