import { createRequire } from "node:module";
import { drizzle } from "drizzle-orm/better-sqlite3";
import type { Database as SqliteDatabase } from "better-sqlite3";
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import * as schema from "./schema.ts";

const require = createRequire(import.meta.url);

export type Database = ReturnType<typeof drizzle<typeof schema>>;

let database: Database | null = null;

export function getDb(): Database {
	if (database) return database;
	const url = process.env.ARTIRFS_DB_URL ?? join(process.cwd(), "data", "artirfs.db");
	mkdirSync(dirname(url), { recursive: true });
	const Sqlite = require("better-sqlite3") as typeof import("better-sqlite3");
	const sqlite: SqliteDatabase = new Sqlite(url);
	sqlite.pragma("journal_mode = WAL");
	sqlite.pragma("foreign_keys = ON");
	database = drizzle(sqlite, { schema });
	return database;
}

export { schema };
