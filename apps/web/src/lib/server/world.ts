import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { isActiveWorldPack, type WorldPack } from "@artirfs/core";
import { docsRoot } from "#lib/server/docs";

export function loadActiveWorldPacks(): WorldPack[] {
	const dir = path.join(docsRoot(), "teaching", "world");
	if (!existsSync(dir)) return [];
	const packs: WorldPack[] = [];
	for (const entry of readdirSync(dir)) {
		if (!entry.endsWith(".json")) continue;
		try {
			const parsed = JSON.parse(readFileSync(path.join(dir, entry), "utf8")) as WorldPack;
			if (isActiveWorldPack(parsed)) packs.push(parsed);
		} catch {
			/* invalid or unreadable packs are ignored; they are never active teaching */
		}
	}
	return packs;
}
