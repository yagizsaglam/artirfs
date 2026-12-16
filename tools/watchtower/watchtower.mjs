#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { verifyChain, hashEntry } from "../../packages/ledger/src/core.js";

const HERE = path.dirname(fileURLToPath(import.meta.url));

function arg(args, name, fallback = "") {
	const i = args.indexOf(`--${name}`);
	return i === -1 ? fallback : args[i + 1] ?? fallback;
}
const has = (args, name) => args.includes(`--${name}`);

export async function inspectWatch({ ledger, anchors = [], previous = null, trust = [], threshold = 0 }) {
	const issues = [];
	if (!Array.isArray(ledger) || ledger.length === 0) {
		return { ok: false, entries: 0, tipSeq: 0, tipHash: null, previous, issues: ["ledger is empty"], anchors: anchors.length };
	}
	const chainIssues = await verifyChain(ledger, { trustedKeys: trust, threshold });
	issues.push(...chainIssues);
	const last = ledger[ledger.length - 1];
	const tipSeq = Number(last.seq);
	const tipHash = hashEntry(last);
	for (const a of anchors) {
		if (Number(a.tipSeq) > ledger.length) issues.push(`anchor tipSeq ${a.tipSeq} beyond ledger length ${ledger.length}`);
		else {
			const entry = ledger[Number(a.tipSeq) - 1];
			if (!entry || hashEntry(entry) !== a.tipHash) issues.push(`anchor tipHash mismatch at seq ${a.tipSeq}`);
		}
	}
	if (previous) {
		if (tipSeq < Number(previous.tipSeq)) issues.push(`rollback detected: tip ${tipSeq} < previous ${previous.tipSeq}`);
		if (tipSeq === Number(previous.tipSeq) && previous.tipHash && tipHash !== previous.tipHash) {
			issues.push(`fork detected at same tip seq ${tipSeq}`);
		}
		if (tipSeq > Number(previous.tipSeq) && previous.tipHash) {
			const old = ledger[Number(previous.tipSeq) - 1];
			if (!old || hashEntry(old) !== previous.tipHash) issues.push("history rewrite detected: previous tip hash no longer in chain");
		}
	}
	return { ok: issues.length === 0, entries: ledger.length, tipSeq, tipHash, previous, anchors: anchors.length, issues };
}

async function main() {
	const args = process.argv.slice(2);
	const source = arg(args, "source", "");
	const ledgerFile = arg(args, "ledger", "");
	const anchorsFile = arg(args, "anchors", "");
	const stateFile = arg(args, "state", path.join(HERE, "state.json"));
	const trust = arg(args, "trust", "").split(",").map((s) => s.trim()).filter(Boolean);
	const threshold = Number(arg(args, "threshold", trust.length ? "1" : "0"));
	let ledger;
	let anchors;
	if (ledgerFile) {
		ledger = JSON.parse(fs.readFileSync(ledgerFile, "utf8"));
		anchors = anchorsFile && fs.existsSync(anchorsFile) ? JSON.parse(fs.readFileSync(anchorsFile, "utf8")) : [];
	} else {
		const base = source.replace(/\/+$/, "");
		if (!base) throw new Error("provide --source <url> or --ledger <file>");
		const lr = await fetch(`${base}/ledger.json`, { signal: AbortSignal.timeout(20_000) });
		if (!lr.ok) throw new Error(`ledger fetch http ${lr.status}`);
		ledger = await lr.json();
		const ar = await fetch(`${base}/anchors.json`, { signal: AbortSignal.timeout(20_000) });
		anchors = ar.ok ? await ar.json() : [];
	}
	let previous = null;
	if (fs.existsSync(stateFile)) {
		try { previous = JSON.parse(fs.readFileSync(stateFile, "utf8")); } catch { previous = null; }
	}
	const result = await inspectWatch({ ledger, anchors, previous, trust, threshold });
	if (result.ok) {
		fs.mkdirSync(path.dirname(stateFile), { recursive: true });
		fs.writeFileSync(stateFile, JSON.stringify({ tipSeq: result.tipSeq, tipHash: result.tipHash, checkedAt: new Date().toISOString() }, null, 2) + "\n");
	}
	console.log(JSON.stringify(result, null, 2));
	process.exitCode = result.ok ? 0 : 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	await main();
}
