#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_ROOT = path.resolve(HERE, "../..");
const SOURCE_EXTENSIONS = [".ts", ".js", ".svelte", ".json", ".css", ".html"];
const ALLOWED_EXTENSIONS = new Set(SOURCE_EXTENSIONS);

function toPosix(p) {
	return p.split(path.sep).join("/");
}

function kindOf(file) {
	if (file.endsWith(".svelte")) return "svelte-component";
	if (file.endsWith(".ts")) return "typescript";
	if (file.endsWith(".js")) return "javascript";
	if (file.endsWith(".css")) return "stylesheet";
	if (file.endsWith(".html")) return "html";
	if (file.endsWith(".json")) return "json";
	return "file";
}

function isInside(root, target) {
	const rel = path.relative(root, target);
	return rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel));
}

function resolveFile(base, webSrc) {
	const candidates = [];
	if (ALLOWED_EXTENSIONS.has(path.extname(base))) candidates.push(base);
	for (const ext of SOURCE_EXTENSIONS) candidates.push(base + ext);
	for (const ext of SOURCE_EXTENSIONS) candidates.push(path.join(base, "index" + ext));
	for (const candidate of candidates) {
		if (!isInside(webSrc, candidate)) continue;
		try {
			const stat = fs.statSync(candidate);
			if (stat.isFile()) return candidate;
		} catch {
			/* not found */
		}
	}
	return null;
}

function scanImports(text) {
	const specs = new Set();
	const fromRe = /\b(?:import|export)\s+(?:type\s+)?(?:[\s\S]*?\s+from\s+)?["']([^"']+)["']/g;
	const dynRe = /\bimport\(\s*["']([^"']+)["']\s*\)/g;
	for (const m of text.matchAll(fromRe)) if (m[1]) specs.add(m[1]);
	for (const m of text.matchAll(dynRe)) if (m[1]) specs.add(m[1]);
	return [...specs];
}

export function readHomeCode(options = {}) {
	const repoRoot = path.resolve(options.repoRoot ?? DEFAULT_ROOT);
	const webRoot = path.join(repoRoot, "apps", "web");
	const webSrc = path.join(webRoot, "src");
	const routesRoot = path.join(webSrc, "routes");
	const libRoot = path.join(webSrc, "lib");
	const route = options.route ?? "/";
	if (typeof route !== "string" || !route.startsWith("/")) throw new Error("route must start with /");
	const routeRel = route.replace(/^\/+|\/+$/g, "");
	const routeDir = routeRel ? path.join(routesRoot, routeRel) : routesRoot;
	const entries = [];

	const rootEntries = ["+layout.server.ts", "+layout.svelte", "+page.server.ts", "+page.svelte"];
	for (const name of rootEntries) {
		const f = path.join(routeDir, name);
		if (fs.existsSync(f) && fs.statSync(f).isFile()) entries.push(f);
	}
	if (routeRel) {
		for (const name of ["+layout.server.ts", "+layout.svelte", "+page.server.ts", "+page.svelte"]) {
			const f = path.join(routesRoot, name);
			if (fs.existsSync(f) && fs.statSync(f).isFile() && !entries.includes(f)) entries.unshift(f);
		}
	}
	const appHtml = path.join(webSrc, "app.html");
	if (!routeRel && fs.existsSync(appHtml)) entries.push(appHtml);
	if (entries.length === 0) throw new Error(`no route files found for ${route}`);

	const seen = new Map();
	const edges = [];
	const external = new Map();
	const queue = [...entries];

	while (queue.length > 0) {
		const file = queue.shift();
		if (!file || seen.has(file)) continue;
		if (!isInside(webSrc, file)) continue;
		let raw;
		try {
			raw = fs.readFileSync(file, "utf8");
		} catch {
			continue;
		}
		const stat = fs.statSync(file);
		const specs = scanImports(raw);
		const imports = [];
		for (const specifier of specs) {
			let kind = "external";
			let resolved = null;
			let base = null;
			if (specifier === "./$types" || specifier.endsWith("/$types")) {
				kind = "framework";
			} else if (specifier.startsWith(".")) {
				kind = "relative";
				base = path.resolve(path.dirname(file), specifier);
			} else if (specifier.startsWith("#lib/")) {
				kind = "alias";
				base = path.join(libRoot, specifier.slice("#lib/".length));
			} else if (specifier.startsWith("$lib/")) {
				kind = "alias";
				base = path.join(libRoot, specifier.slice("$lib/".length));
			} else if (specifier.startsWith("$app/") || specifier.startsWith("$env/")) {
				kind = "framework";
			} else {
				const pkg = specifier.startsWith("@") ? specifier.split("/").slice(0, 2).join("/") : specifier.split("/")[0];
				external.set(pkg, (external.get(pkg) ?? 0) + 1);
			}
			if (base) {
				const found = resolveFile(base, webSrc);
				if (found) {
					resolved = toPosix(path.relative(repoRoot, found));
					imports.push({ specifier, kind, resolved });
					edges.push({ from: toPosix(path.relative(repoRoot, file)), to: resolved, specifier });
					if (!seen.has(found)) queue.push(found);
				} else {
					imports.push({ specifier, kind, resolved: null, missing: true });
				}
			} else {
				imports.push({ specifier, kind, resolved: null });
			}
		}
		const rel = toPosix(path.relative(repoRoot, file));
		const role = rel.includes("/src/routes/")
			? path.basename(file).startsWith("+")
				? path.basename(file).replace(/^\+/, "").replace(/\.(svelte|ts|js)$/, "")
				: "route"
			: rel.endsWith("/app.html")
				? "document-shell"
				: rel.includes("/src/lib/server/")
					? "server-module"
					: rel.includes("/src/lib/")
						? "lib-module"
						: "source";
		seen.set(file, {
			path: rel,
			kind: kindOf(file),
			role,
			bytes: stat.size,
			lines: raw.split(/\r?\n/).length,
			imports,
			external: imports.filter((i) => i.kind === "external").map((i) => i.specifier)
		});
	}

	const files = [...seen.values()].sort((a, b) => a.path.localeCompare(b.path));
	const componentFiles = files.filter((f) => f.kind === "svelte-component").map((f) => f.path);
	const serverModules = files.filter((f) => f.role === "server-module").map((f) => f.path);
	const missingImports = files.flatMap((f) => f.imports.filter((i) => i.missing).map((i) => ({ from: f.path, specifier: i.specifier })));
	const entryPaths = entries.map((f) => toPosix(path.relative(repoRoot, f)));
	return {
		route,
		repoRoot: ".",
		generatedAt: new Date().toISOString(),
		entries: entryPaths,
		files,
		edges,
		external: [...external.entries()].sort((a, b) => b[1] - a[1]).map(([pkg, count]) => ({ package: pkg, imports: count })),
		missingImports,
		summary: {
			files: files.length,
			edges: edges.length,
			components: componentFiles.length,
			serverModules: serverModules.length,
			externalPackages: external.size,
			missingImports: missingImports.length
		}
	};
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
	const args = process.argv.slice(2);
	const flag = (name, fallback = "") => {
		const i = args.indexOf(`--${name}`);
		return i === -1 ? fallback : args[i + 1] ?? fallback;
	};
	const root = flag("root", DEFAULT_ROOT);
	const route = flag("route", "/");
	const out = flag("out");
	const report = readHomeCode({ repoRoot: root, route });
	const text = JSON.stringify(report, null, 2);
	if (out) {
		fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
		fs.writeFileSync(out, text + "\n");
		console.log(`wrote ${out}`);
	} else {
		console.log(text);
	}
	console.log(`route ${report.route}: ${report.summary.files} files, ${report.summary.edges} import edges, ${report.summary.components} components, ${report.summary.serverModules} server modules`);
}
