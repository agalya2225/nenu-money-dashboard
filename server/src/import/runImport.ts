import fs from "node:fs";
import type { DatabaseSync } from "node:sqlite";
import { BANK_CSV_PATH, CARD_JSON_PATH } from "../config.ts";
import { applyCategories } from "./categorise.ts";
import { parseBankCsv } from "./parseBankCsv.ts";
import { parseCreditCardJson } from "./parseCreditCard.ts";
import type { ImportIssueDraft, ParsedTransaction } from "./types.ts";

export type ImportSummary = {
  startedAt: string;
  finishedAt: string;
  inserted: number;
  updated: number;
  skippedDuplicate: number;
  transactionCount: number;
  issueCount: number;
  issues: Array<{
    source: string;
    reason: string;
    detail: string;
  }>;
};

type ExistingRow = {
  category: string;
  category_source: string;
};

type OverrideRow = {
  category: string;
};

function nowIso(): string {
  return new Date().toISOString();
}

function reasonCounts(issues: ImportIssueDraft[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const issue of issues) {
    counts[issue.reason] = (counts[issue.reason] ?? 0) + 1;
  }
  return counts;
}

function upsertTransaction(
  db: DatabaseSync,
  row: ParsedTransaction,
  now: string,
): "inserted" | "updated" {
  const override = db
    .prepare("SELECT category FROM category_overrides WHERE source_id = ?")
    .get(row.sourceId) as OverrideRow | undefined;

  const existing = db
    .prepare("SELECT category, category_source FROM transactions WHERE source_id = ?")
    .get(row.sourceId) as ExistingRow | undefined;

  let category = row.category;
  let categorySource = row.categorySource;
  if (existing?.category_source === "user") {
    category = existing.category;
    categorySource = "user";
  } else if (override) {
    category = override.category;
    categorySource = "user";
  }

  if (!existing) {
    db.prepare(
      `INSERT INTO transactions (
        source, source_id, account_id, posted_on, posted_at, description, counterparty,
        amount_minor, direction, kind, category, category_source, import_warning, raw_json,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      row.source,
      row.sourceId,
      row.accountId,
      row.postedOn,
      row.postedAt,
      row.description,
      row.counterparty,
      row.amountMinor,
      row.direction,
      row.kind,
      category,
      categorySource,
      row.importWarning,
      JSON.stringify(row.raw),
      now,
      now,
    );
    return "inserted";
  }

  db.prepare(
    `UPDATE transactions SET
      posted_on = ?, posted_at = ?, description = ?, counterparty = ?,
      amount_minor = ?, direction = ?, kind = ?,
      category = ?, category_source = ?,
      import_warning = ?, raw_json = ?, updated_at = ?
     WHERE source_id = ?`,
  ).run(
    row.postedOn,
    row.postedAt,
    row.description,
    row.counterparty,
    row.amountMinor,
    row.direction,
    row.kind,
    category,
    categorySource,
    row.importWarning,
    JSON.stringify(row.raw),
    now,
    row.sourceId,
  );
  return "updated";
}

export function runImport(
  db: DatabaseSync,
  paths: { bankPath?: string; cardPath?: string } = {},
): ImportSummary {
  const bankPath = paths.bankPath ?? BANK_CSV_PATH;
  const cardPath = paths.cardPath ?? CARD_JSON_PATH;

  if (!fs.existsSync(bankPath)) {
    throw new Error(`Bank CSV not found at ${bankPath}`);
  }
  if (!fs.existsSync(cardPath)) {
    throw new Error(`Credit card JSON not found at ${cardPath}`);
  }

  const startedAt = nowIso();
  const bank = parseBankCsv(fs.readFileSync(bankPath, "utf8"));
  const card = parseCreditCardJson(fs.readFileSync(cardPath, "utf8"));
  const issues = [...bank.issues, ...card.issues];
  const rows = [...bank.transactions, ...card.transactions];
  applyCategories(rows);

  let inserted = 0;
  let updated = 0;
  const skippedDuplicate = issues.filter((issue) => issue.reason === "duplicate").length;

  db.exec("BEGIN");
  try {
    const runResult = db
      .prepare(
        `INSERT INTO import_runs (
          started_at, finished_at, inserted, updated, skipped_duplicate, warnings_json
        ) VALUES (?, NULL, 0, 0, 0, '[]')`,
      )
      .run(startedAt);
    const runId = Number(runResult.lastInsertRowid);
    const now = nowIso();

    for (const row of rows) {
      const result = upsertTransaction(db, row, now);
      if (result === "inserted") {
        inserted += 1;
      } else {
        updated += 1;
      }
    }

    const insertIssue = db.prepare(
      `INSERT INTO import_issues (
        import_run_id, source, source_id, reason, detail, raw_json, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const issue of issues) {
      insertIssue.run(
        runId,
        issue.source,
        issue.sourceId,
        issue.reason,
        issue.detail,
        JSON.stringify(issue.raw),
        now,
      );
    }

    const finishedAt = nowIso();
    db.prepare(
      `UPDATE import_runs SET
        finished_at = ?, inserted = ?, updated = ?, skipped_duplicate = ?, warnings_json = ?
       WHERE id = ?`,
    ).run(
      finishedAt,
      inserted,
      updated,
      skippedDuplicate,
      JSON.stringify(reasonCounts(issues)),
      runId,
    );

    const countRow = db.prepare("SELECT COUNT(*) AS count FROM transactions").get() as {
      count: number;
    };

    db.exec("COMMIT");

    return {
      startedAt,
      finishedAt,
      inserted,
      updated,
      skippedDuplicate,
      transactionCount: countRow.count,
      issueCount: issues.length,
      issues: issues.map((issue) => ({
        source: issue.source,
        reason: issue.reason,
        detail: issue.detail,
      })),
    };
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
