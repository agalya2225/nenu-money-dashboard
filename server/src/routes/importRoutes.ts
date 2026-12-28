import type { Express } from "express";
import { getDb } from "../db/client.ts";
import { formatImportWarning } from "../import/formatWarning.ts";
import { runImport } from "../import/runImport.ts";

type RunRow = {
  id: number;
  started_at: string;
  finished_at: string | null;
  inserted: number;
  updated: number;
  skipped_duplicate: number;
  warnings_json: string;
};

type IssueRow = {
  source: string;
  reason: string;
  detail: string;
  raw_json: string;
};

export function registerImportRoutes(app: Express): void {
  app.post("/api/import", (_req, res, next) => {
    try {
      const summary = runImport(getDb());
      res.json({ ok: true, ...summary });
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/import/status", (_req, res, next) => {
    try {
      const db = getDb();
      const lastRun = db
        .prepare(
          `SELECT id, started_at, finished_at, inserted, updated, skipped_duplicate, warnings_json
           FROM import_runs
           ORDER BY id DESC
           LIMIT 1`,
        )
        .get() as RunRow | undefined;

      const countRow = db.prepare("SELECT COUNT(*) AS count FROM transactions").get() as {
        count: number;
      };

      if (!lastRun) {
        res.json({ lastRun: null, transactionCount: countRow.count });
        return;
      }

      const issues = db
        .prepare(
          `SELECT source, reason, detail, raw_json
           FROM import_issues WHERE import_run_id = ? ORDER BY id`,
        )
        .all(lastRun.id) as IssueRow[];

      const warnings = issues.map((issue) => formatImportWarning(issue));

      res.json({
        lastRun: {
          id: lastRun.id,
          startedAt: lastRun.started_at,
          finishedAt: lastRun.finished_at,
          inserted: lastRun.inserted,
          updated: lastRun.updated,
          skippedDuplicate: lastRun.skipped_duplicate,
          warningCounts: JSON.parse(lastRun.warnings_json) as Record<string, number>,
          issues: issues.map(({ source, reason, detail }) => ({ source, reason, detail })),
          warnings,
        },
        transactionCount: countRow.count,
      });
    } catch (error) {
      next(error);
    }
  });
}
