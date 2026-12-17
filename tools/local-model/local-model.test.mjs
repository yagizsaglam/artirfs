import { test } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildLocalMessages, buildLocalSystemPrompt, chatWithLocalModel, isLoopbackEndpoint, parseChatCompletion, validateLocalEndpoint } from "./lib.mjs";
import { talkReply } from "../../packages/core/src/talk.ts";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../..");
const dir = path.join(ROOT, "docs", "teaching", "world");
const packs = [JSON.parse(fs.readFileSync(path.join(dir, "charter-world.json"), "utf8"))];

test("local model adapter refuses remote endpoints unless explicit", () => {
	assert.equal(isLoopbackEndpoint("http://127.0.0.1:11434/v1"), true);
	assert.equal(isLoopbackEndpoint("http://localhost:11434/v1"), true);
	assert.equal(isLoopbackEndpoint("https://api.example.com/v1"), false);
	assert.equal(validateLocalEndpoint("http://127.0.0.1:11434/v1"), "http://127.0.0.1:11434/v1");
	assert.throws(() => validateLocalEndpoint("https://api.example.com/v1"), /loopback/);
	assert.equal(validateLocalEndpoint("https://api.example.com/v1", { allowRemote: true }), "https://api.example.com/v1");
});

test("system prompt makes the core authority and marks model knowledge external", () => {
	const known = talkReply({ message: "who are you?", packs });
	const prompt = buildLocalSystemPrompt(known);
	assert.match(prompt, /NOT artirfs's governing mind/);
	assert.match(prompt, /Authoritative core answer/);
	assert.match(prompt, /I am artirfs/);
	const unknown = talkReply({ message: "what is a button?", packs });
	const prompt2 = buildLocalSystemPrompt(unknown);
	assert.match(prompt2, /could not decide/);
	assert.match(prompt2, /Do not pretend the core answered/);
	const messages = buildLocalMessages({ message: "who are you?", history: [{ role: "user", content: "hi" }, { role: "assistant", content: "hello" }], packs });
	assert.equal(messages.messages[0].role, "system");
	assert.equal(messages.messages.at(-1).content, "who are you?");
	assert.equal(messages.messages.length, 4);
	assert.equal(messages.core.understood.selfQuestion, "who");
});

test("parses OpenAI-compatible completion and handles malformed content", () => {
	assert.equal(parseChatCompletion({ choices: [{ message: { content: " hello " } }] }), "hello");
	assert.equal(parseChatCompletion({ choices: [{ message: { content: [{ type: "text", text: "hi" }] } }] }), "hi");
	assert.throws(() => parseChatCompletion({ choices: [{ message: { content: "" } }] }), /empty/);
	assert.throws(() => parseChatCompletion({}), /no message content/);
});

test("chatWithLocalModel calls loopback endpoint, passes core context, and flags external knowledge", async () => {
	let captured = null;
	const server = http.createServer(async (req, res) => {
		let body = "";
		for await (const chunk of req) body += chunk;
		captured = { url: req.url, auth: req.headers.authorization, body: JSON.parse(body) };
		res.writeHead(200, { "content-type": "application/json" });
		res.end(JSON.stringify({ choices: [{ message: { content: "Local voice reply." } }] }));
	});
	await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
	const port = server.address().port;
	try {
		const known = await chatWithLocalModel({ message: "who are you?", endpoint: `http://127.0.0.1:${port}/v1`, model: "test-model", apiKey: "local-test", packs });
		assert.equal(known.reply, "Local voice reply.");
		assert.equal(known.source, "local-model-voice");
		assert.equal(known.externalKnowledge, false);
		assert.equal(known.core.decision, "TEACH");
		assert.equal(captured.url, "/v1/chat/completions");
		assert.equal(captured.auth, "Bearer local-test");
		assert.equal(captured.body.model, "test-model");
		assert.match(captured.body.messages[0].content, /Authoritative core answer/);
		const unknown = await chatWithLocalModel({ message: "what is a button?", endpoint: `http://127.0.0.1:${port}/v1`, model: "test-model", packs });
		assert.equal(unknown.externalKnowledge, true);
		assert.equal(unknown.core.confidence, "unknown");
		assert.match(captured.body.messages[0].content, /could not decide/);
	} finally {
		server.close();
	}
});

test("chatWithLocalModel reports unreachable and http errors without pretending success", async () => {
	await assert.rejects(() => chatWithLocalModel({ message: "hi", endpoint: "http://127.0.0.1:1/v1" }), /unreachable/);
	const server = http.createServer((req, res) => {
		res.writeHead(503, { "content-type": "text/plain" });
		res.end("model loading");
	});
	await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
	const port = server.address().port;
	try {
		await assert.rejects(() => chatWithLocalModel({ message: "hi", endpoint: `http://127.0.0.1:${port}/v1` }), /http 503/);
	} finally {
		server.close();
	}
});
