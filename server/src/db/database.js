import Database from "better-sqlite3";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { mkdirSync } from "node:fs";

const currentDir = dirname(fileURLToPath(import.meta.url));
const databaseDir = join(currentDir, "../../database");

mkdirSync(databaseDir, { recursive: true });

const db = new Database(join(databaseDir, "blackjack.db"));

db.pragma("journal_mode = WAL");

export default db;
