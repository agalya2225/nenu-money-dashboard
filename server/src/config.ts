import path from "node:path";
import { fileURLToPath } from "node:url";

const serverSrcDir = path.dirname(fileURLToPath(import.meta.url));
const serverDir = path.resolve(serverSrcDir, "..");
const repoRoot = path.resolve(serverDir, "..");

export const PORT = Number(process.env.PORT) || 3000;

export const DB_PATH = path.join(serverDir, "data", "app.sqlite");
export const SCHEMA_PATH = path.join(serverSrcDir, "db", "schema.sql");
export const CLIENT_DIST = path.join(repoRoot, "client", "dist");
export const BANK_CSV_PATH = path.join(repoRoot, "data", "bank-account.csv");
export const CARD_JSON_PATH = path.join(repoRoot, "data", "credit-card.json");

/** Inclusive assignment window used for summary totals and monthly buckets. */
export const SUMMARY_START_DATE = "2025-12-01";
export const SUMMARY_END_DATE = "2026-11-30";
