#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import {
	appendEntry,
	hashEntry,
	keygen,
	makeEntry,
	opReturnHex,
	pickBestChain,
	sha256FileHex,
	verifyChain
} from "./core.js";

function fail(msg) {
	console.error(msg);
	process.exit(1);
}

function findRepoRoot(start) {
	let dir = path.resolve(start);
	for (;;) {
		if (fs.existsSync(path.join(dir, "pnpm-workspace.yaml"))) return dir;
		const parent = path.dirname(dir);
		if (parent === dir) return null;
		dir = parent;
	}
}

function argValue(args, flag) {
	const i = args.indexOf(flag);
	if (i === -1) fail(`missing ${flag}`);
	return args[i + 1];
}

function repeatValues(args, flag) {
	const out = [];
	for (let i = 0; i < args.length; i++) {
		if (args[i] === flag) out.push(args[i + 1]);
	}
	return out;
}

const WITNESS_SKIP = new Set(["docs/witness/ledger.json", "docs/witness/anchors.json"]);

function listRepoFiles() {
	const out = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard"], {
		cwd: ROOT,
		encoding: "utf8"
	});
	return out
		.split("\n")
		.filter(Boolean)
		.filter((f) => !WITNESS_SKIP.has(f));
}

function readLedger(ledgerPath) {
	if (!fs.existsSync(ledgerPath)) return [];
	return JSON.parse(fs.readFileSync(ledgerPath, "utf8"));
}

function writeLedger(ledgerPath, entries) {
	fs.mkdirSync(path.dirname(ledgerPath), { recursive: true });
	fs.writeFileSync(ledgerPath, JSON.stringify(entries, null, "\t") + "\n");
}

function loadKey(keyPath) {
	const resolved = path.isAbsolute(keyPath) ? keyPath : path.join(ROOT, keyPath);
	if (!fs.existsSync(resolved)) fail(`key not found: ${keyPath}`);
	return fs.readFileSync(resolved, "utf8").trim();
}

const ROOT = findRepoRoot(process.cwd());
if (!ROOT) fail("not inside the artirfs repo");
const LEDGER_PATH = path.join(ROOT, "docs", "witness", "ledger.json");
const ANCHORS_PATH = path.join(ROOT, "docs", "witness", "anchors.json");
const TRUST_PATH = path.join(ROOT, "docs", "witness", "trust.json");

function loadTrust() {
	if (!fs.existsSync(TRUST_PATH)) return { keys: [], threshold: 0 };
	const t = JSON.parse(fs.readFileSync(TRUST_PATH, "utf8"));
	return { keys: Array.isArray(t.keys) ? t.keys : [], threshold: Number(t.threshold ?? 0) };
}

function trustFrom(args) {
	const t = loadTrust();
	const keys = args.includes("--trust")
		? argValue(args, "--trust")
				.split(",")
				.map((s) => s.trim())
				.filter(Boolean)
		: t.keys;
	const threshold = args.includes("--threshold")
		? parseInt(argValue(args, "--threshold"), 10)
		: t.threshold;
	return { keys, threshold };
}

const [cmd, ...rest] = process.argv.slice(2);

async function main() {
	switch (cmd) {
		case "keygen": {
			const name = rest[0] ?? "key";
			const kp = await keygen();
			const dir = path.join(ROOT, "keys");
			fs.mkdirSync(dir, { recursive: true });
			const file = path.join(dir, `${name}.key`);
			if (fs.existsSync(file)) fail(`refusing to overwrite ${file}`);
			fs.writeFileSync(file, kp.secret + "\n", { mode: 0o600 });
			console.log(`secret key written to keys/${name}.key (gitignored — keep it safe, move to a YubiKey later)`);
			console.log(`public key: ${kp.public}`);
			break;
		}

		case "init": {
			const key = loadKey(argValue(rest, "--key"));
			if (readLedger(LEDGER_PATH).length > 0) fail("ledger already exists");
			const entry = makeEntry({
				seq: 1,
				prev: "0".repeat(64),
				kind: "genesis",
				payload: {
					name: "artirfs",
					built: "Built with DeepSeek with Yagiz",
					statement:
						"artirfs keeps an append-only public witness ledger. Nothing here can be rewritten silently. Anyone may mirror it — one honest mirror is permanent proof.",
					created: new Date().toISOString()
				}
			});
			const { signEntry } = await import("./core.js");
			entry.sigs.push(await signEntry(entry, key));
			writeLedger(LEDGER_PATH, [entry]);
			console.log(`genesis written, tip hash: ${hashEntry(entry)}`);
			break;
		}

		case "append": {
			const kind = argValue(rest, "--kind");
			const payloadFile = rest.includes("--payload-file") ? argValue(rest, "--payload-file") : null;
			const payloadRaw = payloadFile
				? fs.readFileSync(path.resolve(payloadFile), "utf8")
				: argValue(rest, "--payload");
			let payload;
			try {
				payload = JSON.parse(payloadRaw);
			} catch {
				payload = payloadRaw;
			}
			const keys = repeatValues(rest, "--key").map(loadKey);
			if (keys.length === 0) fail("at least one --key is required");
			const entries = readLedger(LEDGER_PATH);
			const entry = await appendEntry(entries, { kind, payload, keys });
			writeLedger(LEDGER_PATH, entries);
			console.log(`appended seq ${entry.seq}, hash: ${hashEntry(entry)}`);
			break;
		}

		case "verify": {
			const { keys: trust, threshold } = trustFrom(rest);
			const file = rest.includes("--file") ? argValue(rest, "--file") : LEDGER_PATH;
			const entries = JSON.parse(fs.readFileSync(path.resolve(file), "utf8"));
			const issues = await verifyChain(entries, { trustedKeys: trust, threshold });
			if (issues.length > 0) {
				console.error("LEDGER INVALID:");
				for (const i of issues) console.error(` - ${i}`);
				process.exit(1);
			}
			const keys = new Set();
			for (const e of entries) for (const s of e.sigs ?? []) keys.add(s.key);
			console.log(
				`ledger valid: ${entries.length} entries, ${keys.size} signer keys, tip ${hashEntry(entries[entries.length - 1])}`
			);
			break;
		}

		case "status": {
			const entries = readLedger(LEDGER_PATH);
			if (entries.length === 0) fail("no ledger yet — run: ledger init --key keys/<name>.key");
			const last = entries[entries.length - 1];
			console.log(`seq: ${last.seq}`);
			console.log(`tip: ${hashEntry(last)}`);
			console.log(`time: ${last.time}`);
			console.log(`kind: ${last.kind}`);
			break;
		}

		case "anchor": {
			const entries = readLedger(LEDGER_PATH);
			if (entries.length === 0) fail("no ledger yet");
			const tip = entries[entries.length - 1];
			const tipHash = hashEntry(tip);
			const hex = opReturnHex(tipHash);
			const anchors = fs.existsSync(ANCHORS_PATH) ? JSON.parse(fs.readFileSync(ANCHORS_PATH, "utf8")) : [];
			if (rest.includes("--confirm")) {
				const txid = argValue(rest, "--confirm");
				const record = anchors.find((a) => a.tipHash === tipHash && a.status === "pending");
				if (!record) fail("no pending anchor for the current tip");
				record.txid = txid;
				record.status = "anchored";
				fs.mkdirSync(path.dirname(ANCHORS_PATH), { recursive: true });
				fs.writeFileSync(ANCHORS_PATH, JSON.stringify(anchors, null, "\t") + "\n");
				console.log(`anchor confirmed: ${txid}`);
			} else {
				const record = { time: new Date().toISOString(), tipSeq: tip.seq, tipHash, opReturnHex: hex, txid: null, status: "pending" };
				anchors.push(record);
				fs.mkdirSync(path.dirname(ANCHORS_PATH), { recursive: true });
				fs.writeFileSync(ANCHORS_PATH, JSON.stringify(anchors, null, "\t") + "\n");
				console.log(`ledger tip ${tip.seq} hash: ${tipHash}`);
				console.log(`OP_RETURN hex: ${hex}`);
				console.log(`broadcast this OP_RETURN from any Bitcoin wallet, then run:`);
				console.log(`  ledger anchor --confirm <txid>`);
			}
			break;
		}

		case "seal": {
			const keys = repeatValues(rest, "--key").map(loadKey);
			if (keys.length === 0) fail("at least one --key is required");
			const files = listRepoFiles();
			const hashes = {};
			for (const f of files) {
				hashes[f] = sha256FileHex(fs.readFileSync(path.join(ROOT, f)));
			}
			const git = execFileSync("git", ["rev-parse", "HEAD"], { cwd: ROOT, encoding: "utf8" }).trim();
			const payload = { git, total: files.length, files: hashes, sealed: new Date().toISOString() };
			const entries = readLedger(LEDGER_PATH);
			const entry = await appendEntry(entries, { kind: "manifest", payload, keys });
			writeLedger(LEDGER_PATH, entries);
			console.log(`sealed ${files.length} files at git ${git.slice(0, 12)}, seq ${entry.seq}`);
			break;
		}

		case "check": {
			const { keys: trust, threshold } = trustFrom(rest);
			const entries = readLedger(LEDGER_PATH);
			const issues = await verifyChain(entries, { trustedKeys: trust, threshold });
			if (issues.length > 0) {
				console.error("NOT OFFICIAL ARTIRFS — ledger is invalid:");
				for (const i of issues) console.error(` - ${i}`);
				process.exit(1);
			}
			const manifest = [...entries].reverse().find((e) => e.kind === "manifest");
			if (!manifest) fail("no manifest entry — run: ledger seal --key keys/<name>.key");
			const mismatches = [];
			const seen = new Set();
			for (const [f, hash] of Object.entries(manifest.payload.files)) {
				seen.add(f);
				const filePath = path.join(ROOT, f);
				if (!fs.existsSync(filePath)) {
					mismatches.push(`${f}: MISSING`);
				} else if (sha256FileHex(fs.readFileSync(filePath)) !== hash) {
					mismatches.push(`${f}: CHANGED`);
				}
			}
			for (const f of listRepoFiles()) {
				if (!seen.has(f)) mismatches.push(`${f}: NEW UNSEALED`);
			}
			if (mismatches.length > 0) {
				console.error("NOT OFFICIAL ARTIRFS — sealed manifest mismatch:");
				for (const m of mismatches) console.error(` - ${m}`);
				process.exit(1);
			}
			console.log(
				`official artirfs: ledger valid, ${manifest.payload.total} files match sealed manifest ${hashEntry(manifest).slice(0, 16)}…`
			);
			break;
		}

		case "artifact-register": {
			const hash = argValue(rest, "--hash");
			const kind = argValue(rest, "--kind");
			const mime = argValue(rest, "--mime");
			const claim = rest.includes("--claim") ? argValue(rest, "--claim") : "unknown";
			const uploader = rest.includes("--uploader") ? argValue(rest, "--uploader") : "unknown";
			const key = argValue(rest, "--key");
			const { registerArtifact } = await import("./register.js");
			const r = await registerArtifact({ hash, kind, mime, claimedOrigin: claim, uploader, keyPath: key });
			console.log(`artifact registered seq ${r.seq}, tip ${r.tip.slice(0, 12)}`);
			break;
		}

		case "key-public": {
			const key = loadKey(argValue(rest, "--key"));
			const { publicFromSecret } = await import("./core.js");
			console.log(await publicFromSecret(key));
			break;
		}

		case "node-register": {
			const name = argValue(rest, "--name");
			const url = argValue(rest, "--url");
			const key = loadKey(argValue(rest, "--key"));
			const entries = readLedger(LEDGER_PATH);
			if (entries.some((e) => e.kind === "node" && e.payload?.name === name)) {
				console.log(`node '${name}' already registered`);
				break;
			}
			const capabilities = rest.includes("--capabilities")
				? argValue(rest, "--capabilities")
						.split(",")
						.map((s) => s.trim())
						.filter(Boolean)
				: ["mirror"];
			let capacity;
			if (rest.includes("--capacity")) {
				const raw = argValue(rest, "--capacity");
				try {
					capacity = JSON.parse(raw);
				} catch {
					capacity = raw;
				}
			}
			let publicKey;
			if (rest.includes("--public-key")) {
				publicKey = argValue(rest, "--public-key");
			} else {
				const { publicFromSecret } = await import("./core.js");
				publicKey = await publicFromSecret(key);
			}
			const payload = { name, url, publicKey, capabilities, joined: new Date().toISOString() };
			if (capacity !== undefined) payload.capacity = capacity;
			const entry = await appendEntry(entries, {
				kind: "node",
				payload,
				keys: [key]
			});
			writeLedger(LEDGER_PATH, entries);
			console.log(
				`node registered seq ${entry.seq}: ${name} (${url}) capabilities ${capabilities.join(",")} key ${publicKey.slice(0, 12)}…`
			);
			break;
		}

		case "node-list": {
			const entries = readLedger(LEDGER_PATH);
			const nodes = entries.filter((e) => e.kind === "node");
			const rows = nodes.map((n) => {
				const name = n.payload?.name ?? "?";
				const last = [...entries]
					.reverse()
					.find((e) => e.kind === "heartbeat" && e.payload?.name === name);
				return {
					name,
					url: n.payload?.url ?? "",
					publicKey: n.payload?.publicKey ?? "",
					capabilities: Array.isArray(n.payload?.capabilities)
						? n.payload.capabilities
						: ["mirror"],
					capacity: n.payload?.capacity ?? null,
					joined: n.payload?.joined ?? null,
					lastHeartbeat: last?.payload?.time ?? null,
					lastTip: last?.payload?.tip ?? null
				};
			});
			if (rest.includes("--json")) {
				console.log(JSON.stringify(rows, null, 2));
			} else {
				for (const n of rows) {
					console.log(
						`${n.name}\t${n.url}\t${n.capabilities.join(",")}\tlast=${n.lastHeartbeat ?? "never"}\tkey=${n.publicKey.slice(0, 12)}…`
					);
				}
			}
			break;
		}

		case "heartbeat": {
			const name = argValue(rest, "--name");
			const key = loadKey(argValue(rest, "--key"));
			const entries = readLedger(LEDGER_PATH);
			const tip = entries.length > 0 ? hashEntry(entries[entries.length - 1]) : null;
			let git = null;
			try {
				git = execFileSync("git", ["rev-parse", "HEAD"], { cwd: ROOT, encoding: "utf8" }).trim();
			} catch {}
			const entry = await appendEntry(entries, {
				kind: "heartbeat",
				payload: { name, time: new Date().toISOString(), tip, git },
				keys: [key]
			});
			writeLedger(LEDGER_PATH, entries);
			console.log(`heartbeat seq ${entry.seq}: ${name} alive, tip ${tip ? tip.slice(0, 12) : "none"}`);
			break;
		}

		case "heartbeat-check": {
			const maxAge = rest.includes("--max-age") ? parseInt(argValue(rest, "--max-age"), 10) : 60;
			const entries = readLedger(LEDGER_PATH);
			const nodes = entries.filter((e) => e.kind === "node");
			if (nodes.length === 0) fail("no registered nodes");
			const now = Date.now();
			let stale = 0;
			for (const n of nodes) {
				const name = n.payload?.name ?? "?";
				const last = [...entries]
					.reverse()
					.find((e) => e.kind === "heartbeat" && e.payload?.name === name);
				if (!last) {
					console.log(`${name}: NEVER BEAT`);
					stale++;
					continue;
				}
				const ageMin = Math.round((now - Date.parse(last.payload.time)) / 60000);
				const status = ageMin > maxAge ? "STALE" : "alive";
				if (status === "STALE") stale++;
				console.log(`${name}: ${status} (${ageMin}m ago, tip ${last.payload.tip?.slice(0, 12)})`);
			}
			if (stale > 0) process.exit(1);
			break;
		}

		case "sync": {
			const peers = argValue(rest, "--peers")
				.split(",")
				.map((s) => s.trim())
				.filter(Boolean);
			if (peers.length === 0) fail("--peers url1,url2 required");
			const { keys: trust, threshold } = trustFrom(rest);
			const local = readLedger(LEDGER_PATH);
			const candidates = [local];
			for (const peer of peers) {
				const url = `${peer.replace(/\/+$/, "")}/ledger.json`;
				try {
					const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
					if (!res.ok) {
						console.error(`peer ${peer}: http ${res.status}`);
						continue;
					}
					candidates.push(await res.json());
				} catch (err) {
					console.error(`peer ${peer}: ${err.message}`);
				}
			}
			const { chain, forks } = await pickBestChain(candidates, { trustedKeys: trust, threshold });
			if (!chain) fail("no valid chain found locally or among peers");
			if (forks.length > 1) {
				console.error(`FORK ALARM: ${forks.length} valid chains with different tips at length ${chain.length}`);
			}
			if (chain.length > local.length) {
				writeLedger(LEDGER_PATH, chain);
				console.log(`synced: ${local.length} -> ${chain.length} entries, tip ${hashEntry(chain[chain.length - 1]).slice(0, 12)}`);
			} else {
				console.log(`up to date (${chain.length} entries), no changes`);
			}
			break;
		}

		case "public-keys": {
			const entries = readLedger(LEDGER_PATH);
			const keys = new Map();
			for (const e of entries) {
				for (const s of e.sigs ?? []) {
					if (!keys.has(s.key)) keys.set(s.key, []);
					keys.get(s.key).push(e.seq);
				}
			}
			for (const [k, seqs] of keys) {
				console.log(`${k}  (signed seqs ${seqs.join(",")})`);
			}
			break;
		}

		default:
			console.log(`artirfs witness ledger
commands:
  ledger keygen <name>              generate a key into keys/<name>.key (gitignored)
  ledger key-public --key <file>    print the public key for a secret key file
  ledger init --key <file>          create the genesis entry
  ledger append --kind <k> --payload '<json>' [--key <file>...]
  ledger append --kind <k> --payload-file <f.json> [--key <file>...]
  ledger verify [--trust pk1,pk2] [--threshold N] [--file <f>]
  ledger status                     show tip
  ledger seal --key <file>          hash every tracked file into a manifest entry
  ledger check [--trust pk1,pk2] [--threshold N]   verify chain + manifest, refuse if tampered
  ledger anchor [--confirm <txid>]  OP_RETURN anchor for the current tip
  ledger sync --peers url1,url2 [--trust pk1,pk2] [--threshold N]
  ledger artifact-register --hash <sha256> --kind <k> --mime <m> [--claim human|ai|unknown] [--uploader <id>] --key <file>
  ledger node-register --name <n> --url <u> [--capabilities mirror,storage,compute] [--capacity <json>] [--public-key <pk>] --key <file>
  ledger node-list [--json]          list registered nodes and their last heartbeat
  ledger heartbeat --name <n> --key <file>
  ledger heartbeat-check [--max-age <min>]
  ledger public-keys                list all signer public keys`);
	}
}

main().catch((err) => fail(err.message));
