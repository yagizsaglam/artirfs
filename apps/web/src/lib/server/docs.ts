import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

export function docsRoot(): string {
	const candidates = [
		process.env.ARTIRFS_DOCS_ROOT,
		process.env.ARTIRFS_DOCS_DIR ? path.resolve(process.env.ARTIRFS_DOCS_DIR, "..") : null,
		path.resolve(process.cwd(), "docs"),
		path.resolve(process.cwd(), "../../docs"),
		path.resolve(process.cwd(), "../docs")
	].filter((p): p is string => Boolean(p));
	for (const candidate of candidates) {
		if (existsSync(path.join(candidate, "PAPER.md"))) return candidate;
	}
	return path.resolve(process.cwd(), "../../docs");
}

export function listDocs(): string[] {
	const root = docsRoot();
	const out: string[] = [];
	function walk(rel: string) {
		const abs = path.join(root, rel);
		if (!existsSync(abs)) return;
		for (const entry of readdirSync(abs)) {
			if (entry.startsWith(".")) continue;
			const nextRel = rel ? `${rel}/${entry}` : entry;
			const nextAbs = path.join(root, nextRel);
			const st = statSync(nextAbs);
			if (st.isDirectory()) walk(nextRel);
			else if (entry.endsWith(".md")) out.push(nextRel);
		}
	}
	walk("");
	return out.sort((a, b) => a.localeCompare(b));
}

export function readDoc(rel: string): { content: string; path: string; title: string } | null {
	const root = docsRoot();
	const clean = rel.replace(/^\/+/, "");
	if (!clean.endsWith(".md")) return null;
	const abs = path.resolve(root, clean);
	if (!abs.startsWith(root + path.sep)) return null;
	if (!existsSync(abs) || !statSync(abs).isFile()) return null;
	const content = readFileSync(abs, "utf8");
	const firstHeading = content.match(/^#\s+(.+)$/m)?.[1]?.trim();
	return {
		content,
		path: clean,
		title: firstHeading || clean.split("/").pop()?.replace(/\.md$/, "") || clean
	};
}
