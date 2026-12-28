import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { DB_PATH, SCHEMA_PATH } from "../config.ts";

let db: DatabaseSync | undefined;

export function initDb(): DatabaseSync {
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

  db = new DatabaseSync(DB_PATH);
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec(fs.readFileSync(SCHEMA_PATH, "utf8"));
  return db;
}

export function getDb(): DatabaseSync {
  if (!db) {
    throw new Error("Database has not been initialised. Call initDb() first.");
  }
  return db;
}
