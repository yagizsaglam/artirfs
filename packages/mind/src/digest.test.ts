import { describe, it, expect } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { buildDigest, listReflections } from "./digest.ts";

function tempRepo() {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "artirfs-mind-"));
	fs.mkdirSync(path.join(dir, "docs", "witness"), { recursive: true });
	fs.mkdirSync(path.join(dir, "ops"), { recursive: true });
	fs.writeFileSync(path.join(dir, "pnpm-workspace.yaml"), "packages:\n");
	return dir;
}

describe("buildDigest", () => {
	it("includes the sections from a real repo shape", () => {
		const dir = tempRepo();
		fs.writeFileSync(path.join(dir, "docs", "RULEBOOK.md"), "R1 — rule one\n".repeat(200));
		fs.writeFileSync(path.join(dir, "docs", "LOGS.md"), "today we built things\n".repeat(200));
		fs.writeFileSync(path.join(dir, "ops", "INCIDENTS.md"), "INC-001\n".repeat(100));
		fs.writeFileSync(path.join(dir, "docs", "witness", "ledger.json"), JSON.stringify([{ seq: 1, kind: "genesis", time: "2026-12-15T00:00:00Z" }]));

		const digest = buildDigest(dir);
		expect(digest).toContain("## ledger");
		expect(digest).toContain("seq 1, last kind genesis");
		expect(digest).toContain("## rulebook");
		expect(digest).toContain("## logs");
		expect(digest).toContain("## incidents");
		expect(digest.length).toBeLessThanOrEqual(24_000);
	});

	it("reads only the most recent reflections", () => {
		const dir = tempRepo();
		const rdir = path.join(dir, "docs", "reflections");
		fs.mkdirSync(rdir, { recursive: true });
		for (const d of ["2026-12-01", "2026-12-02", "2026-12-03"]) {
			fs.writeFileSync(path.join(rdir, `${d}-seq1.md`), `reflection of ${d}`);
		}
		const recent = listReflections(dir, 2);
		expect(recent).toHaveLength(2);
		expect(recent[0]).toContain("2026-12-02");
		expect(recent[1]).toContain("2026-12-03");
	});

	it("includes recent lessons when present", () => {
		const dir = tempRepo();
		const ldir = path.join(dir, "docs", "lessons");
		fs.mkdirSync(ldir, { recursive: true });
		fs.writeFileSync(path.join(ldir, "README.md"), "how lessons work");
		fs.writeFileSync(path.join(ldir, "2026-12-16-schoolroom.md"), "lesson: say I do not know honestly");
		const digest = buildDigest(dir);
		expect(digest).toContain("## lessons");
		expect(digest).toContain("say I do not know honestly");
		expect(digest).not.toContain("how lessons work");
	});

	it("handles a repo without ledger or reflections", () => {
		const dir = tempRepo();
		const digest = buildDigest(dir);
		expect(digest).toContain("no ledger yet");
	});
});
