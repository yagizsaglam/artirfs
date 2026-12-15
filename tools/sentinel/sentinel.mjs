#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = findRoot(process.cwd());
const HERE = path.dirname(fileURLToPath(import.meta.url));

function findRoot(start) {
	let dir = path.resolve(start);
	for (;;) {
		if (fs.existsSync(path.join(dir, "pnpm-workspace.yaml"))) return dir;
		const parent = path.dirname(dir);
		if (parent === dir) throw new Error("not inside the artirfs repo");
		dir = parent;
	}
}

function sh(cmd, args, opts = {}) {
	try {
		return { ok: true, out: execFileSync(cmd, args, { cwd: ROOT, encoding: "utf8", timeout: 120_000, ...opts }).trim() };
	} catch (err) {
		return { ok: false, out: String(err.stdout ?? "").trim() + String(err.stderr ?? "").trim() };
	}
}

function arg(rest, flag) {
	const i = rest.indexOf(flag);
	return i === -1 ? null : rest[i + 1];
}

const [cmd, ...rest] = process.argv.slice(2);

/* ---------- own surface ---------- */
async function ownSurface() {
	const checks = [];
	const ledger = sh("node", ["packages/ledger/src/cli.js", "verify"]);
	checks.push({ name: "ledger verify", ok: ledger.ok, detail: ledger.out.split("\n")[0] ?? "" });

	const heartbeat = sh("node", ["packages/ledger/src/cli.js", "heartbeat-check", "--max-age", "120"]);
	checks.push({ name: "node heartbeat", ok: heartbeat.ok, detail: heartbeat.out.split("\n")[0] ?? "" });

	const audit = sh("pnpm", ["audit", "--json"]);
	if (audit.ok) {
		try {
			const parsed = JSON.parse(audit.out);
			const vulns = parsed?.metadata?.vulnerabilities ?? {};
			const counts = Object.fromEntries(Object.entries(vulns).filter(([, v]) => v > 0));
			checks.push({
				name: "dependency audit",
				ok: Object.keys(counts).length === 0,
				detail: JSON.stringify(counts)
			});
		} catch {
			checks.push({ name: "dependency audit", ok: false, detail: "unparseable audit output" });
		}
	} else {
		checks.push({ name: "dependency audit", ok: false, detail: audit.out.slice(0, 200) });
	}

	const git = sh("git", ["rev-parse", "--short", "HEAD"]);
	checks.push({ name: "git head", ok: git.ok, detail: git.out });

	return checks;
}

/* ---------- public advisories (world watch + our dependencies) ---------- */
function directDeps() {
	const names = new Set();
	for (const pkg of ["apps/web/package.json", "packages/db/package.json", "packages/crypto/package.json", "packages/ledger/package.json", "packages/mind/package.json"]) {
		const f = path.join(ROOT, pkg);
		if (!fs.existsSync(f)) continue;
		const j = JSON.parse(fs.readFileSync(f, "utf8"));
		for (const k of ["dependencies", "devDependencies"]) {
			for (const n of Object.keys(j[k] ?? {})) {
				if (!n.startsWith("@artirfs/")) names.add(n);
			}
		}
	}
	return [...names].sort();
}

function lockfileVersions() {
	const lock = path.join(ROOT, "pnpm-lock.yaml");
	if (!fs.existsSync(lock)) return [];
	const raw = fs.readFileSync(lock, "utf8");
	const versions = [];
	for (const m of raw.matchAll(/^  (?:\/\S* )?([@\w][^:@\n]*)@(\d+\.\d+\.\d+[^\s)"]*):$/gm)) {
		versions.push({ name: m[1], version: m[2] });
	}
	return versions;
}

async function osvScan() {
	const deps = directDeps();
	const all = lockfileVersions();
	const targets = all.filter((v) => deps.includes(v.name));
	const queries = targets.map((t) => ({
		package: { name: t.name, ecosystem: "npm" },
		version: t.version
	}));
	const findings = [];
	for (let i = 0; i < queries.length; i += 40) {
		const batch = queries.slice(i, i + 40);
		try {
			const res = await fetch("https://api.osv.dev/v1/querybatch", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ queries: batch }),
				signal: AbortSignal.timeout(30_000)
			});
			if (!res.ok) continue;
			const data = await res.json();
			data.results?.forEach((r, idx) => {
				if (r.vulns?.length) {
					findings.push({
						pkg: batch[idx].package.name + "@" + batch[idx].version,
						vulns: r.vulns.map((v) => ({ id: v.id, summary: v.summary ?? "" }))
					});
				}
			});
		} catch {}
	}
	return findings;
}

async function worldWatch() {
	try {
		const res = await fetch("https://api.github.com/advisories?ecosystem=npm&per_page=10", {
			signal: AbortSignal.timeout(20_000)
		});
		if (!res.ok) return [];
		const data = await res.json();
		return data.map((a) => ({
			ghsa: a.ghsa_id,
			severity: a.severity,
			summary: (a.summary ?? "").slice(0, 160)
		}));
	} catch {
		return [];
	}
}

/* ---------- report ---------- */
async function run() {
	const own = await ownSurface();
	const osv = await osvScan();
	const world = await worldWatch();
	const report = {
		time: new Date().toISOString(),
		ownSurface: own,
		osvFindings: osv,
		worldWatch: world,
		legal: "sentinel scans artirfs's own surfaces and public advisory feeds only — third-party probing happens only with authorization (see docs/compliance/cybercrime.md)"
	};

	const outDir = path.join(HERE, "reports");
	fs.mkdirSync(outDir, { recursive: true });
	const file = path.join(outDir, `report-${report.time.slice(0, 10)}.json`);
	fs.writeFileSync(file, JSON.stringify(report, null, "\t") + "\n");

	const problems = own.filter((c) => !c.ok).length + osv.length;
	console.log(`sentinel: ${own.length} own-surface checks, ${problems} problems, ${osv.length} osv findings, ${world.length} world advisories`);
	for (const c of own) {
		console.log(`  ${c.ok ? "ok  " : "FAIL"} ${c.name}${c.ok ? "" : " — " + c.detail.slice(0, 120)}`);
	}
	for (const f of osv) {
		console.log(`  VULN ${f.pkg}: ${f.vulns.map((v) => v.id).join(", ")}`);
	}

	if (rest.includes("--record")) {
		const key = arg(rest, "--key");
		const payload = JSON.stringify({
			date: report.time.slice(0, 10),
			ownChecks: own.length,
			ownProblems: own.filter((c) => !c.ok).map((c) => c.name),
			osvFindings: osv.map((f) => f.pkg + ":" + f.vulns.map((v) => v.id).join(",")),
			worldAdvisories: world.length
		});
		const args = ["packages/ledger/src/cli.js", "append", "--kind", "scan", "--payload", payload];
		if (key) args.push("--key", key);
		const r = sh("node", args);
		console.log(r.ok ? `  scan recorded: ${r.out.split("\n")[0]}` : `  record failed: ${r.out.slice(0, 200)}`);
	}

	console.log(`  report: ${path.relative(ROOT, file)}`);
}

if (cmd === "scan") await run();
else {
	console.error("usage: sentinel.mjs scan [--record] [--key <file>]");
	process.exit(1);
}
