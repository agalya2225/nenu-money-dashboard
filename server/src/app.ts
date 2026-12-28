import fs from "node:fs";
import path from "node:path";
import express from "express";
import { CLIENT_DIST, DB_PATH } from "./config.ts";
import { getDb } from "./db/client.ts";
import { registerImportRoutes } from "./routes/importRoutes.ts";
import { registerSummaryRoutes } from "./routes/summary.ts";
import { registerTransactionRoutes } from "./routes/transactions.ts";

export function createApp() {
  const app = express();
  app.use(express.json());

  app.get("/api/health", (_req, res) => {
    const row = getDb()
      .prepare("SELECT COUNT(*) AS count FROM accounts")
      .get() as { count: number };

    res.json({
      ok: true,
      service: "nenu-money-dashboard",
      db: {
        ok: true,
        path: DB_PATH,
        accounts: row.count,
      },
    });
  });

  registerImportRoutes(app);
  registerSummaryRoutes(app);
  registerTransactionRoutes(app);

  if (fs.existsSync(CLIENT_DIST)) {
    app.use(express.static(CLIENT_DIST));
    app.get(/^(?!\/api).*/, (_req, res) => {
      res.sendFile(path.join(CLIENT_DIST, "index.html"));
    });
  }

  app.use(
    (
      err: unknown,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction,
    ) => {
      const message = err instanceof Error ? err.message : "Unexpected error";
      console.error(err);
      res.status(500).json({ ok: false, error: message });
    },
  );

  return app;
}
