import { test } from "node:test";
import assert from "node:assert/strict";
import {
	PUBLIC_HOME_V1,
	darkUserDesign,
	defaultUserDesign,
	generateDesignCss,
	inferLocalDesignInstruction,
	normalizeUserDesign,
	parseDesignResponse,
	userDesignSchema
} from "./design.ts";

test("public home v1 is locked metadata", () => {
	assert.equal(PUBLIC_HOME_V1.id, "public-home");
	assert.equal(PUBLIC_HOME_V1.version, 1);
	assert.equal(PUBLIC_HOME_V1.spec.locked, true);
});

test("default design generates no CSS", () => {
	assert.equal(generateDesignCss(defaultUserDesign()), "");
});

test("dark design generates dark theme and tokens", () => {
	const design = darkUserDesign(defaultUserDesign());
	const css = generateDesignCss(design);
	assert.match(css, /--paper: #0c0e13/);
	assert.match(css, /html, body/);
	assert.match(css, /#0c0e13/);
});

test("custom tokens, hidden ids and CSS are emitted and unsafe closing tags escaped", () => {
	const design = normalizeUserDesign({
		theme: "custom",
		tokens: { "--paper": "#010203", "--ink": "#00ff99" },
		hidden: ["nav", "ask-creator"],
		copy: {},
		customCss: "body { background: #000; } </style><script>alert(1)</script>"
	});
	const css = generateDesignCss(design);
	assert.match(css, /:root:root/);
	assert.match(css, /--paper: #010203/);
	assert.match(css, /data-artirfs-id="nav"/);
	assert.doesNotMatch(css, /<\/style/i);
});

test("design validation rejects bad tokens and oversized css", () => {
	assert.equal(userDesignSchema.safeParse({ ...defaultUserDesign(), tokens: { "--bad": "1; color:red" } }).success, false);
	assert.equal(userDesignSchema.safeParse({ ...defaultUserDesign(), customCss: "x".repeat(60001) }).success, false);
	assert.equal(userDesignSchema.safeParse({ ...defaultUserDesign(), theme: "neon" }).success, false);
	assert.equal(userDesignSchema.safeParse(defaultUserDesign()).success, true);
});

test("local fallback instructions handle dark, hide/show, reset", () => {
	const base = defaultUserDesign();
	assert.equal(inferLocalDesignInstruction("dark mode", base)?.theme, "dark");
	assert.deepEqual(inferLocalDesignInstruction("hide nav", base)?.hidden, ["nav"]);
	assert.deepEqual(inferLocalDesignInstruction("show nav", { ...base, hidden: ["nav"] })?.hidden, []);
	assert.deepEqual(inferLocalDesignInstruction("reset everything", { ...base, theme: "dark" }), base);
	assert.equal(inferLocalDesignInstruction("paint it like a sunset", base), null);
});

test("model response parse handles fenced JSON and preserves missing fields", () => {
	const current = { ...defaultUserDesign(), hidden: ["nav" as const], copy: { "legal": "terms" } };
	const parsed = parseDesignResponse(
		"```json\n{\"version\":1,\"theme\":\"custom\",\"tokens\":{\"--paper\":\"#000\"},\"customCss\":\"body{background:#000}\"}\n```",
		current
	);
	assert.ok(parsed);
	assert.equal(parsed.theme, "custom");
	assert.equal(parsed.tokens["--paper"], "#000");
	assert.deepEqual(parsed.hidden, ["nav"]);
	assert.deepEqual(parsed.copy, { legal: "terms" });
	assert.equal(parseDesignResponse("not json", current), null);
});
