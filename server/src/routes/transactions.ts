import type { Express } from "express";
import { getDb } from "../db/client.ts";
import { isCategory } from "../import/categories.ts";
import { isParseError, parseTransactionQuery } from "../query/filters.ts";
import { listTransactions } from "../services/transactionService.ts";

type TransactionRow = {
  id: number;
  source: string;
  account_id: string;
  posted_on: string;
  posted_at: string | null;
  description: string;
  counterparty: string | null;
  amount_minor: number;
  direction: string;
  kind: string;
  category: string;
  category_source: string;
  import_warning: string | null;
};

function toJson(row: TransactionRow) {
  return {
    id: row.id,
    source: row.source,
    accountId: row.account_id,
    postedOn: row.posted_on,
    postedAt: row.posted_at,
    description: row.description,
    counterparty: row.counterparty,
    amountMinor: row.amount_minor,
    direction: row.direction,
    kind: row.kind,
    category: row.category,
    categorySource: row.category_source,
    importWarning: row.import_warning,
  };
}

export function registerTransactionRoutes(app: Express): void {
  app.get("/api/transactions", (req, res, next) => {
    try {
      const query = parseTransactionQuery(req.query);
      if (isParseError(query)) {
        res.status(400).json({ ok: false, error: query.error });
        return;
      }
      res.json(listTransactions(getDb(), query));
    } catch (error) {
      next(error);
    }
  });

  app.patch("/api/transactions/:id", (req, res, next) => {
    try {
      const id = Number(req.params.id);
      const category = typeof req.body?.category === "string" ? req.body.category : "";
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ ok: false, error: "Invalid transaction id" });
        return;
      }
      if (!isCategory(category)) {
        res.status(400).json({ ok: false, error: "Unknown category" });
        return;
      }

      const db = getDb();
      const existing = db
        .prepare("SELECT id, source_id FROM transactions WHERE id = ?")
        .get(id) as { id: number; source_id: string } | undefined;
      if (!existing) {
        res.status(404).json({ ok: false, error: "Transaction not found" });
        return;
      }

      const now = new Date().toISOString();
      db.prepare(
        `UPDATE transactions
         SET category = ?, category_source = 'user', updated_at = ?
         WHERE id = ?`,
      ).run(category, now, id);
      db.prepare(
        `INSERT INTO category_overrides (source_id, category, updated_at)
         VALUES (?, ?, ?)
         ON CONFLICT(source_id) DO UPDATE SET category = excluded.category, updated_at = excluded.updated_at`,
      ).run(existing.source_id, category, now);

      const row = db
        .prepare(
          `SELECT id, source, account_id, posted_on, posted_at, description, counterparty,
                  amount_minor, direction, kind, category, category_source, import_warning
           FROM transactions WHERE id = ?`,
        )
        .get(id) as TransactionRow;

      res.json({ ok: true, transaction: toJson(row) });
    } catch (error) {
      next(error);
    }
  });
}
