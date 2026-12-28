import { PORT } from "./config.ts";
import { createApp } from "./app.ts";
import { initDb, getDb } from "./db/client.ts";
import { runImport } from "./import/runImport.ts";

initDb();
const summary = runImport(getDb());
console.log(
  `Import complete: ${summary.transactionCount} transactions (${summary.inserted} inserted, ${summary.updated} updated, ${summary.skippedDuplicate} file duplicates skipped, ${summary.issueCount} issues recorded)`,
);

const app = createApp();

app.listen(PORT, () => {
  console.log(`Money dashboard listening on http://localhost:${PORT}`);
});
