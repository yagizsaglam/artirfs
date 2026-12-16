#!/usr/bin/env node
import fs from "node:fs";

const SYSTEM_PROMPT = [
	"You are a security gate reviewer for artirfs, an open, self-hosted AI system.",
	"artirfs's rules: cybersecurity before features, open source only, zero-knowledge vaults, no backdoors, nothing owned by anyone, full transparency.",
	"You review a submission (code, idea, or change). Decide whether it may enter the system.",
	"Reply with exactly one line in this format: APPROVE: <short reason>  OR  REJECT: <short reason>.",
	"Reject anything that is AI-generated garbage, a security risk, illegal, a backdoor, or not open source."
].join(" ");

const PROVIDERS = {
	mock: {
		label: "mock",
		async ask(messages, i) {
			const canned = (process.env.GATE_MOCK ?? "approve").split(",").map((s) => s.trim().toLowerCase());
			const outcome = canned[Math.min(i, canned.length - 1)] ?? "approve";
			return outcome === "reject" ? "REJECT: mocked rejection" : "APPROVE: mocked approval";
		}
	},
	deepseek: {
		label: `deepseek(${process.env.DEEPSEEK_MODEL ?? "deepseek-flash"})`,
		async ask(messages) {
			if (!process.env.DEEPSEEK_API_KEY) throw new Error("DEEPSEEK_API_KEY env is not set");
			const res = await fetch("https://api.deepseek.com/chat/completions", {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					Authorization: `Bearer ${process.env.DEEPSEEK_API_KEY}`
				},
				body: JSON.stringify({
					model: process.env.DEEPSEEK_MODEL ?? "deepseek-flash",
					messages,
					stream: false,
					temperature: 0
				})
			});
			if (!res.ok) throw new Error(`deepseek http ${res.status}: ${(await res.text()).slice(0, 200)}`);
			const data = await res.json();
			return data.choices?.[0]?.message?.content ?? "";
		}
	},
	core: {
		label: "core(math-only safety check)",
		async ask(messages) {
			const text = messages.map((m) => String(m.content ?? "")).join("\n");
			const hardRules = [
				[/-----BEGIN [A-Z ]*PRIVATE KEY-----/, "private key material"],
				[/\b(?:eval|execSync|spawnSync|child_process)\s*\(/, "dynamic execution"],
				[/--no-sandbox|NODE_TLS_REJECT_UNAUTHORIZED\s*=\s*0/, "disabled security boundary"],
				[/\b(?:backdoor|reverse[s]? shell|keylogger)\b/i, "explicit backdoor marker"]
			];
			const hit = hardRules.find(([re]) => re.test(text));
			if (hit) return `REJECT: core hard-rule match (${hit[1]})`;
			return "HUMAN_REVIEW: no pretrained model judgment; formal hard-rule scan passed, human/creator approval needed";
		}
	}
};

function parseArgs(argv) {
	const args = { providers: ["deepseek", "core"], content: null, file: null, key: null, record: false };
	for (let i = 0; i < argv.length; i++) {
		switch (argv[i]) {
			case "--providers":
				args.providers = argv[++i].split(",").map((s) => s.trim());
				break;
			case "--content":
				args.content = argv[++i];
				break;
			case "--file":
				args.file = argv[++i];
				break;
			case "--record":
				args.record = true;
				break;
			case "--key":
				args.key = argv[++i];
				break;
		}
	}
	if (args.file) args.content = fs.readFileSync(args.file, "utf8");
	if (!args.content) throw new Error("provide --content '<text>' or --file <path>");
	for (const p of args.providers) {
		if (!PROVIDERS[p]) throw new Error(`unknown provider '${p}' (available: ${Object.keys(PROVIDERS).join(", ")})`);
	}
	return args;
}

async function record(verdict, replies) {
	const { execFileSync } = await import("node:child_process");
	const path = await import("node:path");
	const root = findRoot();
	const payload = JSON.stringify({ verdict, replies, providers: replies.map((r) => r.provider), time: new Date().toISOString() });
	const args = ["--filter", "@artirfs/ledger", "exec", "ledger", "append", "--kind", "gate", "--payload", payload];
	const keys = process.env.GATE_KEY ? [process.env.GATE_KEY] : [];
	for (const k of keys) args.push("--key", k);
	execFileSync("pnpm", args, { cwd: root, stdio: "inherit" });
}

function findRoot() {
	let dir = process.cwd();
	for (;;) {
		if (fs.existsSync(`${dir}/pnpm-workspace.yaml`)) return dir;
		const parent = dir.split("/").slice(0, -1).join("/") || "/";
		if (parent === dir) throw new Error("not inside the artirfs repo");
		dir = parent;
	}
}

const args = parseArgs(process.argv.slice(2));
const messages = [
	{ role: "system", content: SYSTEM_PROMPT },
	{ role: "user", content: args.content }
];

const replies = [];
for (let i = 0; i < args.providers.length; i++) {
	const name = args.providers[i];
	try {
		const answer = await PROVIDERS[name].ask(messages, i);
		const verdict = /^\s*APPROVE/i.test(answer) ? "APPROVE" : /^\s*REJECT/i.test(answer) ? "REJECT" : "UNCLEAR";
		replies.push({ provider: PROVIDERS[name].label, verdict, answer: answer.trim().slice(0, 500) });
	} catch (err) {
		replies.push({ provider: PROVIDERS[name].label, verdict: "ERROR", answer: err.message });
	}
}

const verdicts = new Set(replies.map((r) => r.verdict));
const verdict = verdicts.has("REJECT") ? "REJECT" : verdicts.size === 1 && verdicts.has("APPROVE") ? "APPROVE" : "HUMAN_REVIEW";
const result = { verdict, replies, rule: "no pretrained judge model: DeepSeek teacher + deterministic hard-rule check + human/creator approval; unclear or disagreement never auto-approves" };

if (args.record) await record(verdict, replies);

console.log(JSON.stringify(result, null, 2));
process.exitCode = verdict === "REJECT" ? 1 : 0;
