import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { readHomeCode } from "./code-reader.mjs";
import { readPage } from "./page-reader.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../..");

test("code reader maps the homepage source graph read-only without dumping source", () => {
	const report = readHomeCode({ repoRoot: ROOT, route: "/" });
	assert.ok(report.entries.includes("apps/web/src/routes/+page.svelte"));
	assert.ok(report.entries.includes("apps/web/src/routes/+layout.svelte"));
	assert.ok(report.entries.includes("apps/web/src/routes/+layout.server.ts"));
	assert.ok(report.summary.files >= 10);
	assert.ok(report.summary.components >= 3);
	assert.ok(report.summary.serverModules >= 2);
	assert.equal(report.missingImports.length, 0);
	const page = report.files.find((f) => f.path === "apps/web/src/routes/+page.svelte");
	assert.equal(page.role, "page");
	assert.ok(page.imports.some((i) => i.specifier.startsWith("#lib/") && i.resolved));
	assert.ok(page.imports.some((i) => i.kind === "external"));
	assert.ok(report.external.some((e) => e.package === "svelte"));
	assert.ok(!JSON.stringify(report).includes("function "), "report must not contain source code");
});

test("read-home --code-only writes code graph + reading markdown to a temp directory", () => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "artirfs-reading-"));
	const r = spawnSync(process.execPath, [path.join(HERE, "read-home.mjs"), "--base", "", "--code-only", "--out", dir], { encoding: "utf8" });
	assert.equal(r.status, 0, r.stderr);
	const code = JSON.parse(fs.readFileSync(path.join(dir, "home.code.json"), "utf8"));
	const md = fs.readFileSync(path.join(dir, "home.reading.md"), "utf8");
	assert.equal(code.route, "/");
	assert.match(md, /Source code graph/);
	assert.match(md, /\+page\.svelte/);
	fs.rmSync(dir, { recursive: true, force: true });
});

test("ask-home combines observed page element, source hits and an honest question", () => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "artirfs-ask-home-"));
	const pageFile = path.join(dir, "page.json");
	const codeFile = path.join(dir, "code.json");
	fs.writeFileSync(pageFile, JSON.stringify({
		url: "http://localhost/",
		title: "test",
		controls: [{ tag: "a", id: null, role: null, type: null, label: "Legal", href: "/legal", disabled: false, rect: { x: 1, y: 2, width: 3, height: 4 }, classes: "" }],
		landmarks: [],
		headings: []
	}));
	fs.writeFileSync(codeFile, JSON.stringify({ files: [{ path: "apps/web/src/routes/+layout.svelte" }] }));
	const probe = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "reading", "home.code.json"), "utf8"));
	const srcFile = probe.files.find((f) => f.path.endsWith("+layout.svelte"));
	if (!srcFile) throw new Error("home layout not in graph");
	const found = spawnSync(process.execPath, [path.join(HERE, "ask-home.mjs"), "--element", "Legal", "--page", pageFile, "--code", codeFile, "--json"], { encoding: "utf8" });
	assert.equal(found.status, 0, found.stderr);
	const data = JSON.parse(found.stdout);
	assert.equal(data.visual.status, "found");
	assert.equal(data.visual.matches[0].href, "/legal");
	assert.equal(data.readOnly, true);
	assert.equal(data.certainty, "observed");
	const missing = spawnSync(process.execPath, [path.join(HERE, "ask-home.mjs"), "--element", "nothing", "--page", pageFile, "--code", codeFile, "--json"], { encoding: "utf8" });
	const missingData = JSON.parse(missing.stdout);
	assert.equal(missingData.visual.status, "unknown");
	assert.match(missingData.question, /nothing/);
	fs.rmSync(dir, { recursive: true, force: true });
});

test("trace-home CLI combines observed element, destinations and handler bindings", () => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "artirfs-trace-home-"));
	const pageFile = path.join(dir, "page.json");
	const codeFile = path.join(dir, "code.json");
	fs.writeFileSync(pageFile, JSON.stringify({
		url: "http://localhost/",
		title: "test",
		controls: [{ tag: "a", id: null, role: null, type: null, label: "Legal", href: "/legal", disabled: false, rect: { x: 1, y: 2, width: 3, height: 4 }, classes: "" }],
		landmarks: [],
		headings: []
	}));
	fs.writeFileSync(codeFile, JSON.stringify({ files: [{ path: "apps/web/src/routes/+page.svelte" }] }));
	const r = spawnSync(process.execPath, [path.join(HERE, "trace-home.mjs"), "--element", "Legal", "--page", pageFile, "--code", codeFile, "--json"], { encoding: "utf8" });
	assert.equal(r.status, 0, r.stderr);
	const data = JSON.parse(r.stdout);
	assert.equal(data.status, "found");
	assert.deepEqual(data.observedDestinations, [{ label: "Legal", href: "/legal" }]);
	assert.ok(data.handlerBindings.some((b) => b.text.includes('href="/legal"')));
	assert.ok(data.sourceHits.some((h) => h.file.endsWith("+page.svelte")));
	assert.equal(data.certainty, "observed");
	fs.rmSync(dir, { recursive: true, force: true });
});

test("page interactions are refused on non-local targets", async () => {
	await assert.rejects(
		() => readPage({ base: "https://artirfs.com", route: "/", clickSelector: "a[href='/legal']" }),
		/only on localhost\/staging/
	);
});

test("reading schoolroom asks and traces on fixtures", () => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "artirfs-reading-school-"));
	fs.writeFileSync(path.join(dir, "home.page.json"), JSON.stringify({
		url: "http://localhost/",
		controls: [
			{ tag: "a", id: null, role: null, type: null, label: "Legal", href: "/legal", disabled: false, rect: { x: 1, y: 2, width: 3, height: 4 }, classes: "" },
			{ tag: "textarea", id: null, role: null, type: null, label: "talk to artirfs", href: null, disabled: false, rect: { x: 4, y: 5, width: 6, height: 7 }, classes: "" }
		],
		landmarks: [{ tag: "form", role: null, id: null, classes: "talk", label: "", rect: { x: 4, y: 5, width: 6, height: 7 } }],
		headings: [],
		interactions: [{ name: "focus", selector: "textarea", before: { activeTag: "body" }, after: { activeTag: "textarea" } }]
	}));
	fs.writeFileSync(path.join(dir, "home.code.json"), JSON.stringify({ files: [{ path: "apps/web/src/routes/+page.svelte" }] }));
	const r = spawnSync(process.execPath, [path.join(HERE, "reading-schoolroom.mjs"), "--dir", dir], { encoding: "utf8" });
	assert.equal(r.status, 0, r.stderr + r.stdout);
	assert.match(r.stdout, /passed: 5\/5/);
	fs.rmSync(dir, { recursive: true, force: true });
});

test("cause-home builds an observed contrast and candidate chain, not a proven cause", () => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "artirfs-cause-"));
	const rect = (w, h) => ({ x: 1, y: 2, width: w, height: h });
	fs.writeFileSync(path.join(dir, "home.page.json"), JSON.stringify({
		url: "http://localhost/",
		controls: [],
		landmarks: [],
		headings: [],
		interactions: [
			{ name: "focus", selector: "textarea", before: { activeTag: "body", rect: rect(5, 6), container: { classes: "talk", rect: rect(10, 20) } }, after: { activeTag: "textarea", rect: rect(5, 6), container: { classes: "talk", rect: rect(10, 20) } } },
			{ name: "type-without-submit", selector: "textarea", before: { activeTag: "textarea", rect: rect(5, 6), container: { classes: "talk", rect: rect(10, 20) } }, after: { activeTag: "textarea", rect: rect(50, 6), container: { classes: "talk expanded", rect: rect(100, 20) } } }
		]
	}));
	fs.writeFileSync(path.join(dir, "home.code.json"), JSON.stringify({ files: [{ path: "apps/web/src/routes/+page.svelte" }] }));
	const r = spawnSync(process.execPath, [path.join(HERE, "cause-home.mjs"), "--dir", dir], { encoding: "utf8" });
	assert.equal(r.status, 0, r.stderr + r.stdout);
	const data = JSON.parse(fs.readFileSync(path.join(dir, "home.cause.json"), "utf8"));
	assert.equal(data.causalStatus, "candidate");
	assert.equal(data.certaintyOfObservations, "observed");
	assert.match(data.observed.contrast, /Focus-only interaction did not change/);
	assert.ok(data.candidateChain.some((c) => c.includes("Observed: synthetic input")));
	assert.ok(data.evidence.some((e) => e.query === "class:expanded" && e.hits.length > 0));
	assert.match(data.note, /not proof/);
	fs.rmSync(dir, { recursive: true, force: true });
});
