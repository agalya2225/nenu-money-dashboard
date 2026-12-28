import type { Express } from "express";
import { getDb } from "../db/client.ts";
import { categoryList } from "../import/categorise.ts";
import { isParseError, parseDashboardFilter } from "../query/filters.ts";
import { getExpensesByCategory, getSummary } from "../services/summaryService.ts";

export function registerSummaryRoutes(app: Express): void {
  app.get("/api/summary", (req, res, next) => {
    try {
      const filter = parseDashboardFilter(req.query);
      if (isParseError(filter)) {
        res.status(400).json({ ok: false, error: filter.error });
        return;
      }
      res.json(getSummary(getDb(), filter));
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/summary/categories", (req, res, next) => {
    try {
      const filter = parseDashboardFilter(req.query);
      if (isParseError(filter)) {
        res.status(400).json({ ok: false, error: filter.error });
        return;
      }
      res.json(getExpensesByCategory(getDb(), filter));
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/categories", (_req, res) => {
    res.json({ categories: categoryList() });
  });
}
