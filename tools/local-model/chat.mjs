#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { fileURLToPath } from "node:url";
import { chatWithLocalModel, DEFAULT_LOCAL_ENDPOINT, DEFAULT_LOCAL_MODEL, validateLocalEndpoint } from "./lib.mjs";
import { isActiveWorldPack } from "../../packages/core/src/world.ts";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../..");
const args = process.argv.slice(2);
const flag = (name, fallback = "") => {
	const i = args.indexOf(`--${name}`);
	return i === -1 ? fallback : args[i + 1] ?? fallback;
};
const has = (name) => args.includes(`--${name}`);

function loadActivePacks() {
	const dir = path.join(ROOT, "docs", "teaching", "world");
	if (!fs.existsSync(dir)) return [];
	const packs = [];
	for (const entry of fs.readdirSync(dir)) {
		if (!entry.endsWith(".json")) continue;
		try {
			const parsed = JSON.parse(fs.readFileSync(path.join(dir, entry), "utf8"));
			if (isActiveWorldPack(parsed)) packs.push(parsed);
		} catch {
			/* ignore invalid packs */
		}
	}
	return packs;
}

const endpoint = flag("endpoint", process.env.ARTIRFS_LOCAL_ENDPOINT ?? DEFAULT_LOCAL_ENDPOINT);
const model = flag("model", process.env.ARTIRFS_LOCAL_MODEL ?? DEFAULT_LOCAL_MODEL);
const apiKey = flag("api-key", process.env.ARTIRFS_LOCAL_API_KEY ?? "");
const allowRemote = has("allow-remote");
const once = flag("once");
const json = has("json");
const packs = loadActivePacks();

async function ask(message, history) {
	const result = await chatWithLocalModel({
		message,
		endpoint,
		model,
		apiKey: apiKey || undefined,
		history,
		packs,
		allowRemote
	});
	if (json) {
		console.log(JSON.stringify(result, null, 2));
	} else {
		console.log(`\nartirfs (local voice · ${result.model}):\n${result.reply}\n`);
		console.log(`[core ${result.core.decision}/${result.core.confidence} · ${result.externalKnowledge ? "external model knowledge" : "restating core answer"}]`);
		console.log(`[${result.note}]\n`);
	}
	return result;
}

try {
	validateLocalEndpoint(endpoint, { allowRemote });
	if (once) {
		await ask(once, []);
		process.exit(0);
	}
	console.log("artirfs local voice — optional open-weight model + weightless core");
	console.log(`endpoint: ${endpoint} · model: ${model} · mode: ${allowRemote ? "remote allowed" : "local loopback only"}`);
	console.log("plain words only · no telemetry · no auto-training · /reset · /exit");
	const rl = readline.createInterface({ input, output });
	const history = [];
	try {
		for (;;) {
			const line = (await rl.question("you: ")).trim();
			if (!line) continue;
			if (line === "/exit" || line === "/quit") break;
			if (line === "/reset") {
				history.length = 0;
				console.log("history cleared (local only).");
				continue;
			}
			try {
				const result = await ask(line, history);
				history.push({ role: "user", content: line }, { role: "assistant", content: result.reply });
				if (history.length > 20) history.splice(0, history.length - 20);
			} catch (err) {
				console.error(`error: ${err instanceof Error ? err.message : String(err)}`);
			}
		}
	} finally {
		rl.close();
	}
} catch (err) {
	console.error(`local-model: ${err instanceof Error ? err.message : String(err)}`);
	process.exit(1);
}
