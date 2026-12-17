#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readHomeCode } from "./code-reader.mjs";
import { readPage } from "./page-reader.mjs";
import { comparePageModels } from "../../packages/core/src/reading.ts";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../..");

function summaryMarkdown({ code, page, mobilePage, comparison, base }) {
	const lines = [
		`# artirfs reading — home page ${new Date().toISOString()}`,
		"",
		"*Read-only observation. Not active teaching; human teaching remains required.*",
		"",
		"## Source code graph",
		"",
		`- Route: \`${code.route}\``,
		`- Entry files: ${code.entries.map((e) => `\`${e}\``).join(", ")}`,
		`- Files reached: ${code.summary.files} (${code.summary.components} Svelte components, ${code.summary.serverModules} server modules)`,
		`- Import edges: ${code.summary.edges}; external packages: ${code.summary.externalPackages}; missing imports: ${code.summary.missingImports}`,
		"",
		"### Files",
		...code.files.map((f) => `- \`${f.path}\` — ${f.kind}, ${f.role}, ${f.bytes} B`),
		"",
		"### External packages",
		...(code.external.length ? code.external.map((e) => `- ${e.package} (${e.imports})`) : ["- none"]),
		""
	];
	if (page) {
		lines.push(
			"## Rendered page model (desktop)",
			"",
			`- URL: ${page.url}`,
			`- Title: ${page.title}`,
			`- Target: ${base}${code.route}`,
			`- Viewport: ${page.target.width}×${page.target.height}${page.target.mobile ? " (mobile)" : ""}`,
			`- Document: ${page.document.scrollWidth}×${page.document.scrollHeight}`,
			`- Body: bg ${page.bodyStyles.backgroundColor}, color ${page.bodyStyles.color}, font ${page.bodyStyles.fontFamily}`,
			`- Headings: ${page.headings.length}; controls: ${page.controls.length}; landmarks: ${page.landmarks.length}; images: ${page.images.length}`,
			"",
			"### Headings",
			...(page.headings.length ? page.headings.map((h) => `- ${h.tag}: ${h.text || "(empty)"}`) : ["- none"]),
			"",
			"### Visible controls",
			...(page.controls.length
				? page.controls.map(
						(c) =>
							`- ${c.tag}${c.type ? `[${c.type}]` : ""} \"${c.label || "(unlabeled)"}\" at (${c.rect.x}, ${c.rect.y}) ${c.rect.width}×${c.rect.height}${c.disabled ? " (disabled)" : ""}${c.id ? ` #${c.id}` : ""}`
					)
				: ["- none"]),
			"",
			"### Landmarks",
			...(page.landmarks.length
				? page.landmarks.slice(0, 60).map((l) => `- ${l.tag}${l.id ? `#${l.id}` : ""} at (${l.rect.x}, ${l.rect.y}) ${l.rect.width}×${l.rect.height} — ${l.label || l.classes || ""}`)
				: ["- none"]),
			""
		);
		if (page.interactions?.length) {
			lines.push("### Observed interactions (read-only)");
			for (const it of page.interactions) {
				const b = it.before ?? {};
				const a = it.after ?? {};
				lines.push(
					`- ${it.name} on \`${it.selector}\`: found=${Boolean(a.found)}; rect before ${JSON.stringify(b.rect ?? null)} → after ${JSON.stringify(a.rect ?? null)}; container before ${JSON.stringify(b.container?.rect ?? null)} → after ${JSON.stringify(a.container?.rect ?? null)}; active before ${b.activeTag ?? "none"} → after ${a.activeTag ?? "none"}`,
					"- This records an observed state change; it does not by itself explain which code caused it."
				);
			}
			lines.push("");
		}
	}
	if (mobilePage) {
		lines.push(
			"## Rendered page model (mobile)",
			"",
			`- Viewport: ${mobilePage.target.width}×${mobilePage.target.height} (mobile)`,
			`- Document: ${mobilePage.document.scrollWidth}×${mobilePage.document.scrollHeight}`,
			`- Headings: ${mobilePage.headings.length}; controls: ${mobilePage.controls.length}; landmarks: ${mobilePage.landmarks.length}; images: ${mobilePage.images.length}`,
			"",
			"### Mobile visible controls",
			...(mobilePage.controls.length
				? mobilePage.controls.map(
						(c) => `- ${c.tag}${c.type ? `[${c.type}]` : ""} \"${c.label || "(unlabeled)"}\" at (${c.rect.x}, ${c.rect.y}) ${c.rect.width}×${c.rect.height}${c.href ? ` → ${c.href}` : ""}`
					)
				: ["- none"]),
			""
		);
	}
	if (comparison) {
		lines.push(
			"## Desktop vs mobile comparison (observed)",
			"",
			`- Desktop document: ${comparison.a.document?.scrollWidth}×${comparison.a.document?.scrollHeight}; mobile document: ${comparison.b.document?.scrollWidth}×${comparison.b.document?.scrollHeight}`,
			`- Controls only on desktop: ${comparison.onlyA.length ? comparison.onlyA.join(", ") : "none"}`,
			`- Controls only on mobile: ${comparison.onlyB.length ? comparison.onlyB.join(", ") : "none"}`,
			"- Moved controls:",
			...(comparison.controls.filter((c) => c.moved).length
				? comparison.controls
						.filter((c) => c.moved)
						.map((c) => `  - \"${c.label}\": ${JSON.stringify(c.rectA)} → ${JSON.stringify(c.rectB)}`)
				: ["  - none"]),
			`- Note: ${comparison.note}`,
			""
		);
	}
	return lines.join("\n") + "\n";
}

const args = process.argv.slice(2);
const flag = (name, fallback = "") => {
	const i = args.indexOf(`--${name}`);
	return i === -1 ? fallback : args[i + 1] ?? fallback;
};
const route = flag("route", "/");
const outDir = path.resolve(flag("out", "data/reading"));
const base = (flag("base", "http://127.0.0.1:4173") || "").replace(/\/+$/, "");
const skipPage = args.includes("--code-only");

try {
	const code = readHomeCode({ repoRoot: ROOT, route });
	fs.mkdirSync(outDir, { recursive: true });
	fs.writeFileSync(path.join(outDir, "home.code.json"), JSON.stringify(code, null, 2) + "\n");
	let page = null;
	let mobilePage = null;
	let comparison = null;
	const localBase = /^https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(base);
	const focusSelector = flag("focus-selector", route === "/" && localBase ? "textarea" : "");
	const typeSelector = flag("type-selector", "");
	const clickSelector = flag("click-selector", "");
	const skipMobile = args.includes("--desktop-only");
	if (!skipPage && base) {
		try {
			page = await readPage({
				base,
				route,
				focusSelector: focusSelector || undefined,
				typeSelector: typeSelector || undefined,
				clickSelector: clickSelector || undefined
			});
			fs.writeFileSync(path.join(outDir, "home.page.json"), JSON.stringify(page, null, 2) + "\n");
			if (!skipMobile) {
				mobilePage = await readPage({ base, route, width: 390, height: 844, mobile: true });
				fs.writeFileSync(path.join(outDir, "home.mobile.page.json"), JSON.stringify(mobilePage, null, 2) + "\n");
				comparison = comparePageModels(page, mobilePage);
				fs.writeFileSync(path.join(outDir, "home.comparison.json"), JSON.stringify(comparison, null, 2) + "\n");
			}
		} catch (err) {
			console.error(`page read skipped: ${err instanceof Error ? err.message : String(err)}`);
		}
	}
	fs.writeFileSync(path.join(outDir, "home.reading.md"), summaryMarkdown({ code, page, mobilePage, comparison, base }));
	console.log(`code: ${code.summary.files} files, ${code.summary.edges} import edges`);
	if (page) console.log(`page: ${page.headings.length} headings, ${page.controls.length} controls, ${page.landmarks.length} landmarks, ${page.interactions?.length ?? 0} interaction(s)`);
	else console.log("page: skipped");
	if (mobilePage) console.log(`mobile: ${mobilePage.headings.length} headings, ${mobilePage.controls.length} controls, ${mobilePage.landmarks.length} landmarks`);
	if (comparison) console.log(`comparison: ${comparison.onlyA.length} desktop-only controls, ${comparison.onlyB.length} mobile-only controls, ${comparison.controls.filter((c) => c.moved).length} moved`);
	console.log(`wrote ${path.relative(process.cwd(), outDir)}/home.reading.md`);
} catch (err) {
	console.error(`read-home: ${err instanceof Error ? err.message : String(err)}`);
	process.exit(1);
}
