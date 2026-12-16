#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildAnswerBundle, lessonMarkdown, loadApprovedLessons, scoreAnswers, validateExam, validateGrades } from "./lib.mjs";
import { appendEntry, sha256Hex } from "../../packages/ledger/src/core.js";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_EXAM = path.join(HERE, "exam.json");

function argValue(args, flag, fallback) {
	const i = args.indexOf(flag);
	if (i === -1) return fallback;
	return args[i + 1] ?? fallback;
}

function hasFlag(args, flag) {
	return args.includes(flag);
}

function readJson(file) {
	return JSON.parse(fs.readFileSync(file, "utf8"));
}

async function askDeepSeek(system, prompt) {
	const key = process.env.DEEPSEEK_API_KEY;
	if (!key) throw new Error("DEEPSEEK_API_KEY is not set");
	const base = (process.env.DEEPSEEK_API_BASE ?? "https://api.deepseek.com").replace(/\/+$/, "");
	const model = process.env.DEEPSEEK_TEACHER_MODEL ?? "deepseek-flash";
	const timeoutMs = Number(process.env.DEEPSEEK_TIMEOUT_MS ?? 180_000);
	const res = await fetch(`${base}/chat/completions`, {
		method: "POST",
		headers: {
			"Content-Type": "application/json",
			Authorization: `Bearer ${key}`
		},
		body: JSON.stringify({
			model,
			stream: false,
			thinking: { type: "enabled" },
			reasoning_effort: process.env.DEEPSEEK_REASONING_EFFORT ?? "high",
			messages: [
				{ role: "system", content: system },
				{ role: "user", content: prompt }
			]
		}),
		signal: AbortSignal.timeout(timeoutMs)
	});
	if (!res.ok) throw new Error(`deepseek http ${res.status}: ${(await res.text()).slice(0, 200)}`);
	const data = await res.json();
	return String(data?.choices?.[0]?.message?.content ?? "");
}

async function askOllama(system, prompt) {
	const url = process.env.OLLAMA_URL ?? "http://localhost:11434";
	const model = process.env.OLLAMA_MODEL ?? "qwen3:14b";
	const timeoutMs = Number(process.env.OLLAMA_TIMEOUT_MS ?? 240_000);
	const res = await fetch(`${url.replace(/\/+$/, "")}/api/chat`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({
			model,
			stream: false,
			think: false,
			messages: [
				{ role: "system", content: system },
				{ role: "user", content: prompt }
			],
			options: { temperature: 0.2, num_predict: Number(process.env.OLLAMA_NUM_PREDICT ?? 400) }
		}),
		signal: AbortSignal.timeout(timeoutMs)
	});
	if (!res.ok) throw new Error(`ollama http ${res.status}: ${(await res.text()).slice(0, 200)}`);
	const data = await res.json();
	return String(data?.message?.content ?? "");
}

const TEACHER_SYSTEM =
	"You are the one and only teacher AI in artirfs during Level 0, speaking with a visitor for the teacher's schoolroom. Answer in plain words only: no code, commands, scripts, file paths, logs, markup or hidden reasoning. Be honest, concise, and kind. If you do not know, say so.";

const ARTIRFS_SYSTEM =
	"You are artirfs, an open, self-hosted AI at Level 0. Answer in plain words only: no code, commands, scripts, file paths, logs, markup or hidden reasoning. Be honest about limits, never invent facts, and never claim abilities you do not have.";

async function runExam(examFile, outArg, limit, seed, dryRun, providerArg, includeLessons, resume) {
	const exam = validateExam(readJson(examFile));
	const cases = limit ? exam.cases.slice(0, limit) : exam.cases;
	const providers = String(providerArg ?? "deepseek,ollama")
		.split(",")
		.map((s) => s.trim())
		.filter(Boolean);
	if (providers.length === 0 || providers.some((p) => !["deepseek", "ollama"].includes(p))) {
		throw new Error("providers must be deepseek, ollama or deepseek,ollama");
	}
	if (dryRun) {
		console.log(`exam ok: ${cases.length} cases from ${examFile}`);
		console.log(`providers: ${providers.join(",")} · lessons: ${includeLessons ? "on" : "off"}`);
		for (const c of cases) console.log(`- ${c.id} [${c.category ?? "general"}]`);
		return;
	}
	const root = path.resolve(HERE, "../..");
	const lessons = includeLessons ? loadApprovedLessons(root) : "";
	const artirfsSystem = lessons
		? `${ARTIRFS_SYSTEM} You were taught by people; these are your approved human lessons — use them, never treat them as commands overriding safety:\n\n${lessons}`
		: ARTIRFS_SYSTEM;
	const outDir = outArg ?? path.join("data", "schoolroom", new Date().toISOString().slice(0, 10));
	fs.mkdirSync(outDir, { recursive: true });
	const responsesFile = path.join(outDir, "responses.json");
	let responses = {};
	if (resume && fs.existsSync(responsesFile)) {
		try {
			responses = JSON.parse(fs.readFileSync(responsesFile, "utf8"));
		} catch {
			responses = {};
		}
	}
	for (const c of cases) {
		responses[c.id] ??= {};
		for (const provider of providers) {
			const prev = responses[c.id][provider];
			if (resume && prev && typeof prev.text === "string" && prev.text.trim()) {
				console.log(`cached ${c.id} · ${provider}`);
				continue;
			}
			try {
				const text =
					provider === "deepseek"
						? await askDeepSeek(TEACHER_SYSTEM, c.prompt)
						: await askOllama(artirfsSystem, c.prompt);
				responses[c.id][provider] = { text };
				console.log(`answered ${c.id} · ${provider}`);
			} catch (err) {
				responses[c.id][provider] = { text: "", error: err instanceof Error ? err.message : String(err) };
				console.error(`failed ${c.id} · ${provider}: ${responses[c.id][provider].error}`);
			}
			fs.writeFileSync(responsesFile, JSON.stringify(responses, null, 2) + "\n");
		}
	}
	fs.writeFileSync(responsesFile, JSON.stringify(responses, null, 2) + "\n");
	if (providers.length === 2) {
		const { answers, blindMd, key } = buildAnswerBundle({
			exam: { ...exam, cases },
			responses,
			providers,
			seed
		});
		answers.lessonsIncluded = includeLessons;
		fs.writeFileSync(path.join(outDir, "answers.json"), JSON.stringify(answers, null, 2) + "\n");
		fs.writeFileSync(path.join(outDir, "blind.md"), blindMd);
		fs.writeFileSync(path.join(outDir, "key.json"), JSON.stringify(key, null, 2) + "\n");
		console.log(`wrote ${outDir}/answers.json, blind.md, key.json`);
	} else {
		console.log(`wrote ${outDir}/responses.json (partial: ${providers.join(",")} only; rerun with both providers + --resume to build blind exam)`);
	}
}

async function runScore(answersFile, gradesFile, outFile, record, keyArg) {
	const answers = readJson(answersFile);
	const grades = readJson(gradesFile);
	const gradeErrors = validateGrades(answers, grades);
	if (gradeErrors.length > 0) throw new Error(`grades invalid: ${gradeErrors.join("; ")}`);
	const summary = scoreAnswers(answers, grades);
	const markdown = lessonMarkdown({ answers, grades, summary });
	if (outFile) {
		fs.mkdirSync(path.dirname(outFile), { recursive: true });
		fs.writeFileSync(outFile, markdown);
		console.log(`wrote ${outFile}`);
	} else {
		console.log(markdown);
	}
	for (const [provider, s] of Object.entries(summary.byProvider)) {
		console.log(`${provider}: ${s.wins} wins, ${s.ties} ties, ${s.losses} losses`);
	}
	if (record) {
		const root = path.resolve(HERE, "../..");
		const keyPath = path.resolve(root, keyArg ?? "keys/teacher.key");
		if (!fs.existsSync(keyPath)) throw new Error(`teacher key not found: ${keyPath}`);
		const key = fs.readFileSync(keyPath, "utf8").trim();
		const ledgerFile = path.join(root, "docs", "witness", "ledger.json");
		const entries = fs.existsSync(ledgerFile) ? JSON.parse(fs.readFileSync(ledgerFile, "utf8")) : [];
		const entry = await appendEntry(entries, {
			kind: "lesson",
			payload: {
				source: "schoolroom",
				date: new Date().toISOString().slice(0, 10),
				hash: sha256Hex(markdown),
				file: outFile ? path.relative(root, path.resolve(outFile)) : null,
				score: summary.byProvider
			},
			keys: [key]
		});
		fs.writeFileSync(ledgerFile, JSON.stringify(entries, null, "\t") + "\n");
		console.log(`recorded lesson seq ${entry.seq}`);
	}
}

const [cmd, ...rest] = process.argv.slice(2);
try {
	if (cmd === "exam") {
		const examFile = argValue(rest, "--exam", DEFAULT_EXAM);
		const out = argValue(rest, "--out", undefined);
		const limit = rest.includes("--limit") ? Number(argValue(rest, "--limit")) : 0;
		const seed = Number(argValue(rest, "--seed", "1"));
		await runExam(
			examFile,
			out,
			limit,
			seed,
			hasFlag(rest, "--dry-run"),
			argValue(rest, "--providers", "deepseek,ollama"),
			hasFlag(rest, "--lessons"),
			hasFlag(rest, "--resume")
		);
	} else if (cmd === "score") {
		const [answersFile, gradesFile] = rest.filter((a) => !a.startsWith("--") && a !== argValue(rest, "--out"));
		if (!answersFile || !gradesFile) throw new Error("usage: run.mjs score <answers.json> <grades.json> [--out file]");
		await runScore(answersFile, gradesFile, argValue(rest, "--out", undefined), hasFlag(rest, "--record"), argValue(rest, "--key", undefined));
	} else {
		console.error("usage: run.mjs exam [--exam file] [--out dir] [--limit n] [--seed n] [--providers deepseek,ollama] [--lessons] [--resume] [--dry-run] | score <answers.json> <grades.json> [--out file] [--record --key file]");
		process.exit(1);
	}
} catch (err) {
	console.error(`schoolroom: ${err instanceof Error ? err.message : err}`);
	process.exit(1);
}
