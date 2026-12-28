import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, describe, it } from "node:test";
import { BANK_CSV_PATH, CARD_JSON_PATH, SCHEMA_PATH } from "../config.ts";
import { runImport } from "./runImport.ts";

const openMemoryDb = () => {
  const db = new DatabaseSync(":memory:");
  db.exec(fs.readFileSync(SCHEMA_PATH, "utf8"));
  return db;
};

const writeTemp = (name: string, contents: string) => {
  const file = path.join(os.tmpdir(), `nenu-${name}-${Date.now()}-${Math.random()}.txt`);
  fs.writeFileSync(file, contents);
  return file;
};

const bankFixture = `Txn Date,Value Date,Description,Ref No,Debit,Credit,Balance
01/12/2025,01/12/2025,NEFT CR-EXAMPLE SOFTWARE PVT LTD-SALARY DEC 2025-N1,1,,"1,000.00","1,000.00"
11/05/2026,11/05/2026,POS 459100XXXXXX1234 P FRIEND,2,100.00,,"900.00"
11/05/2026,11/05/2026,POS 459100XXXXXX1234 P FRIEND,2,100.00,,"900.00"
,,TOTAL,,"100.00","1,000.00","900.00"
`;

const cardFixture = JSON.stringify({
  transactions: [
    {
      id: "ctx_one",
      posted_at: "2026-08-01T20:26:18+05:30",
      merchant: "CINEPLEX MOVIES",
      amount_minor: 49400,
      type: "charge",
      label: "ENTERTAINMENT",
    },
    {
      id: "ctx_one",
      posted_at: "2026-08-01T20:26:18+05:30",
      merchant: "CINEPLEX MOVIES",
      amount_minor: 49400,
      type: "charge",
      label: "ENTERTAINMENT",
    },
  ],
});

const sumAmountMinor = (db: DatabaseSync) => {
  const row = db.prepare("SELECT SUM(amount_minor) AS total FROM transactions").get() as {
    total: number | null;
  };
  return row.total ?? 0;
};

const databases: DatabaseSync[] = [];
afterEach(() => {
  while (databases.length > 0) {
    databases.pop()?.close();
  }
});

describe("runImport", () => {
  it("does not create extra rows when the same files are imported twice", () => {
    const db = openMemoryDb();
    databases.push(db);
    const bankPath = writeTemp("bank", bankFixture);
    const cardPath = writeTemp("card", cardFixture);

    const first = runImport(db, { bankPath, cardPath });
    const firstSum = sumAmountMinor(db);
    const second = runImport(db, { bankPath, cardPath });

    assert.equal(first.inserted, 3);
    assert.equal(first.updated, 0);
    assert.equal(first.skippedDuplicate, 2);
    assert.equal(first.transactionCount, 3);

    assert.equal(second.inserted, 0);
    assert.equal(second.updated, 3);
    assert.equal(second.skippedDuplicate, 2);
    assert.equal(second.transactionCount, first.transactionCount);
    assert.equal(sumAmountMinor(db), firstSum);
  });

  it("preserves a user category correction on re-import", () => {
    const db = openMemoryDb();
    databases.push(db);
    const bankPath = writeTemp("bank-cat", bankFixture);
    const cardPath = writeTemp("card-cat", cardFixture);

    runImport(db, { bankPath, cardPath });
    const row = db
      .prepare("SELECT source_id FROM transactions WHERE description LIKE '%SALARY%'")
      .get() as { source_id: string };

    db.prepare(
      "UPDATE transactions SET category = ?, category_source = 'user' WHERE source_id = ?",
    ).run("Salary", row.source_id);
    db.prepare("INSERT INTO category_overrides (source_id, category, updated_at) VALUES (?, ?, ?)").run(
      row.source_id,
      "Salary",
      new Date().toISOString(),
    );

    runImport(db, { bankPath, cardPath });
    const again = db
      .prepare("SELECT category, category_source FROM transactions WHERE source_id = ?")
      .get(row.source_id) as { category: string; category_source: string };

    assert.equal(again.category, "Salary");
    assert.equal(again.category_source, "user");
  });

  it("imports the real assignment files twice without changing counts or amounts", () => {
    const db = openMemoryDb();
    databases.push(db);

    const first = runImport(db, { bankPath: BANK_CSV_PATH, cardPath: CARD_JSON_PATH });
    const firstSum = sumAmountMinor(db);
    const second = runImport(db, { bankPath: BANK_CSV_PATH, cardPath: CARD_JSON_PATH });

    assert.equal(first.transactionCount, 804);
    assert.equal(first.inserted, 804);
    assert.equal(first.skippedDuplicate, 3);
    assert.equal(second.inserted, 0);
    assert.equal(second.updated, 804);
    assert.equal(second.transactionCount, 804);
    assert.equal(second.skippedDuplicate, 3);
    assert.equal(sumAmountMinor(db), firstSum);

    const bankCount = db.prepare("SELECT COUNT(*) AS c FROM transactions WHERE source = 'bank'").get() as {
      c: number;
    };
    const cardCount = db.prepare("SELECT COUNT(*) AS c FROM transactions WHERE source = 'card'").get() as {
      c: number;
    };
    assert.equal(bankCount.c, 484);
    assert.equal(cardCount.c, 320);

    const reasons = db
      .prepare(
        `SELECT reason, COUNT(*) AS c FROM import_issues
         WHERE import_run_id = (SELECT MAX(id) FROM import_runs)
         GROUP BY reason`,
      )
      .all() as Array<{ reason: string; c: number }>;
    const byReason = Object.fromEntries(reasons.map((row) => [row.reason, row.c]));
    assert.equal(byReason.duplicate, 3);
    assert.equal(byReason.invalid_date, 1);
    assert.equal(byReason.inferred_amount, 1);
    assert.equal(byReason.summary_row, 1);
  });
});
