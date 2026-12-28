import assert from "node:assert/strict";
import fs from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { afterEach, describe, it } from "node:test";
import { BANK_CSV_PATH, CARD_JSON_PATH, SCHEMA_PATH } from "../config.ts";
import { runImport } from "../import/runImport.ts";
import { getExpensesByCategory, getSummary, monthsInRange } from "./summaryService.ts";

const databases: DatabaseSync[] = [];

afterEach(() => {
  while (databases.length > 0) {
    databases.pop()?.close();
  }
});

const openMemoryDb = () => {
  const db = new DatabaseSync(":memory:");
  db.exec(fs.readFileSync(SCHEMA_PATH, "utf8"));
  databases.push(db);
  return db;
};

let seq = 0;

function insertTx(
  db: DatabaseSync,
  row: {
    postedOn: string;
    amountMinor: number;
    kind: "income" | "expense" | "transfer" | "refund" | "fee";
    source?: "bank" | "card";
    description?: string;
    category?: string;
  },
) {
  seq += 1;
  const source = row.source ?? "bank";
  db.prepare(
    `INSERT INTO transactions (
      source, source_id, account_id, posted_on, posted_at, description, counterparty,
      amount_minor, direction, kind, category, category_source, import_warning, raw_json,
      created_at, updated_at
    ) VALUES (?, ?, ?, ?, NULL, ?, NULL, ?, ?, ?, ?, 'rule', NULL, '{}', datetime('now'), datetime('now'))`,
  ).run(
    source,
    `${source}-test-${seq}`,
    source,
    row.postedOn,
    row.description ?? row.kind,
    row.amountMinor,
    row.kind === "income" || row.kind === "refund" ? "in" : "out",
    row.kind,
    row.category ?? "Other",
  );
}

describe("monthsInRange", () => {
  it("includes every month from Dec 2025 through Nov 2026", () => {
    const months = monthsInRange("2025-12-01", "2026-11-30");
    assert.equal(months.length, 12);
    assert.equal(months[0], "2025-12");
    assert.equal(months[11], "2026-11");
    assert.ok(months.includes("2026-02"));
  });
});

describe("getSummary", () => {
  it("counts only kind=income as income", () => {
    const db = openMemoryDb();
    insertTx(db, { postedOn: "2026-01-01", amountMinor: 85_000_00, kind: "income" });
    insertTx(db, { postedOn: "2026-01-02", amountMinor: 400_00, kind: "transfer" });
    insertTx(db, { postedOn: "2026-01-03", amountMinor: 150_00, kind: "refund" });
    assert.equal(getSummary(db).incomeMinor, 85_000_00);
  });

  it("computes expenses as expense + fee - refund", () => {
    const db = openMemoryDb();
    insertTx(db, { postedOn: "2026-01-10", amountMinor: 1_000_00, kind: "expense" });
    insertTx(db, { postedOn: "2026-01-11", amountMinor: 118_00, kind: "fee" });
    insertTx(db, { postedOn: "2026-01-12", amountMinor: 200_00, kind: "refund" });
    assert.equal(getSummary(db).expensesMinor, 1_000_00 + 118_00 - 200_00);
  });

  it("excludes transfers from income and expenses", () => {
    const db = openMemoryDb();
    insertTx(db, { postedOn: "2026-04-05", amountMinor: 10_000_00, kind: "transfer" });
    insertTx(db, { postedOn: "2026-04-05", amountMinor: 2_000_00, kind: "transfer" });
    const summary = getSummary(db);
    assert.equal(summary.incomeMinor, 0);
    assert.equal(summary.expensesMinor, 0);
    assert.equal(summary.netMinor, 0);
  });

  it("does not count card bill payments or bank bill pays as expenses", () => {
    const db = openMemoryDb();
    insertTx(db, {
      postedOn: "2026-05-15",
      amountMinor: 22_299_00,
      kind: "transfer",
      source: "bank",
      description: "BILLPAY DR-MTB CREDIT CARD XX7788",
    });
    insertTx(db, {
      postedOn: "2026-05-15",
      amountMinor: 22_299_00,
      kind: "transfer",
      source: "card",
      description: "PAYMENT RECEIVED - THANK YOU",
    });
    insertTx(db, {
      postedOn: "2026-05-10",
      amountMinor: 5_000_00,
      kind: "expense",
      source: "card",
      description: "FRESH MART",
    });
    const summary = getSummary(db);
    assert.equal(summary.expensesMinor, 5_000_00);
    assert.equal(summary.incomeMinor, 0);
  });

  it("reduces expenses when a refund is recorded, and does not add it to income", () => {
    const db = openMemoryDb();
    insertTx(db, { postedOn: "2026-06-01", amountMinor: 3_714_00, kind: "expense" });
    insertTx(db, { postedOn: "2026-06-10", amountMinor: 3_714_00, kind: "refund" });
    const summary = getSummary(db);
    assert.equal(summary.incomeMinor, 0);
    assert.equal(summary.expensesMinor, 0);
  });

  it("groups by posted_on month and fills months with zero activity", () => {
    const db = openMemoryDb();
    insertTx(db, { postedOn: "2026-01-15", amountMinor: 92_000_00, kind: "income" });
    insertTx(db, { postedOn: "2026-03-01", amountMinor: 500_00, kind: "expense" });

    const summary = getSummary(db);
    assert.equal(summary.byMonth.length, 12);

    const dec = summary.byMonth.find((row) => row.month === "2025-12");
    const jan = summary.byMonth.find((row) => row.month === "2026-01");
    const feb = summary.byMonth.find((row) => row.month === "2026-02");
    const mar = summary.byMonth.find((row) => row.month === "2026-03");

    assert.deepEqual(dec, { month: "2025-12", incomeMinor: 0, expensesMinor: 0, netMinor: 0 });
    assert.equal(jan?.incomeMinor, 92_000_00);
    assert.equal(jan?.expensesMinor, 0);
    assert.deepEqual(feb, { month: "2026-02", incomeMinor: 0, expensesMinor: 0, netMinor: 0 });
    assert.equal(mar?.expensesMinor, 500_00);
    assert.equal(mar?.netMinor, -500_00);
  });

  it("computes net as income minus expenses", () => {
    const db = openMemoryDb();
    insertTx(db, { postedOn: "2026-02-01", amountMinor: 10_000_00, kind: "income" });
    insertTx(db, { postedOn: "2026-02-02", amountMinor: 4_000_00, kind: "expense" });
    insertTx(db, { postedOn: "2026-02-03", amountMinor: 500_00, kind: "fee" });
    insertTx(db, { postedOn: "2026-02-04", amountMinor: 200_00, kind: "refund" });
    insertTx(db, { postedOn: "2026-02-05", amountMinor: 9_000_00, kind: "transfer" });
    const summary = getSummary(db);
    const expenses = 4_000_00 + 500_00 - 200_00;
    assert.equal(summary.expensesMinor, expenses);
    assert.equal(summary.netMinor, 10_000_00 - expenses);
  });

  it("matches SQL totals on the real imported files", () => {
    const db = openMemoryDb();
    runImport(db, { bankPath: BANK_CSV_PATH, cardPath: CARD_JSON_PATH });
    const summary = getSummary(db);

    const sql = db
      .prepare(
        `SELECT
           COALESCE(SUM(CASE WHEN kind = 'income' THEN amount_minor ELSE 0 END), 0) AS income,
           COALESCE(SUM(CASE WHEN kind IN ('expense', 'fee') THEN amount_minor ELSE 0 END), 0)
             - COALESCE(SUM(CASE WHEN kind = 'refund' THEN amount_minor ELSE 0 END), 0) AS expenses
         FROM transactions
         WHERE posted_on >= '2025-12-01' AND posted_on <= '2026-11-30'`,
      )
      .get() as { income: number; expenses: number };

    const transferLeak = db
      .prepare(
        `SELECT COALESCE(SUM(amount_minor), 0) AS total
         FROM transactions
         WHERE kind = 'transfer'
           AND posted_on >= '2025-12-01' AND posted_on <= '2026-11-30'`,
      )
      .get() as { total: number };

    const billpays = db
      .prepare(
        `SELECT COALESCE(SUM(amount_minor), 0) AS total
         FROM transactions
         WHERE kind = 'transfer'
           AND (
             description LIKE '%BILLPAY%CREDIT CARD%'
             OR description = 'PAYMENT RECEIVED - THANK YOU'
           )`,
      )
      .get() as { total: number };

    assert.equal(summary.incomeMinor, sql.income);
    assert.equal(summary.expensesMinor, sql.expenses);
    assert.equal(summary.netMinor, sql.income - sql.expenses);
    assert.ok(transferLeak.total > 0);
    assert.equal(billpays.total, 43_001_465 * 2);
    assert.equal(summary.byMonth.length, 12);
    assert.equal(
      summary.byMonth.reduce((sum, row) => sum + row.incomeMinor, 0),
      summary.incomeMinor,
    );
    assert.equal(
      summary.byMonth.reduce((sum, row) => sum + row.expensesMinor, 0),
      summary.expensesMinor,
    );
  });
});

describe("getExpensesByCategory", () => {
  it("uses expense + fee − refund per category and omits transfers and income", () => {
    const db = openMemoryDb();
    insertTx(db, { postedOn: "2026-03-01", amountMinor: 2_000_00, kind: "expense", category: "Groceries" });
    insertTx(db, { postedOn: "2026-03-02", amountMinor: 500_00, kind: "expense", category: "Groceries" });
    insertTx(db, { postedOn: "2026-03-03", amountMinor: 200_00, kind: "refund", category: "Groceries" });
    insertTx(db, { postedOn: "2026-03-04", amountMinor: 118_00, kind: "fee", category: "Fees & Charges" });
    insertTx(db, { postedOn: "2026-03-05", amountMinor: 85_000_00, kind: "income", category: "Salary" });
    insertTx(db, { postedOn: "2026-03-06", amountMinor: 10_000_00, kind: "transfer", category: "Transfers" });
    insertTx(db, { postedOn: "2026-03-07", amountMinor: 5_000_00, kind: "transfer", category: "Investments" });

    const byCategory = getExpensesByCategory(db);
    const groceries = byCategory.categories.find((row) => row.category === "Groceries");
    const fees = byCategory.categories.find((row) => row.category === "Fees & Charges");

    assert.equal(byCategory.expensesMinor, 2_000_00 + 500_00 + 118_00 - 200_00);
    assert.equal(groceries?.amountMinor, 2_000_00 + 500_00 - 200_00);
    assert.equal(fees?.amountMinor, 118_00);
    assert.equal(
      byCategory.categories.reduce((sum, row) => sum + row.amountMinor, 0),
      byCategory.expensesMinor,
    );
    assert.equal(
      byCategory.categories.some((row) => row.category === "Salary" || row.category === "Transfers"),
      false,
    );
  });

  it("matches Phase C expenses on the real files, and a user correction only moves spend between buckets", () => {
    const db = openMemoryDb();
    runImport(db, { bankPath: BANK_CSV_PATH, cardPath: CARD_JSON_PATH });

    const beforeSummary = getSummary(db);
    const beforeCategories = getExpensesByCategory(db);
    assert.equal(beforeCategories.expensesMinor, beforeSummary.expensesMinor);
    assert.equal(beforeSummary.incomeMinor, 111_797_900);
    assert.equal(beforeSummary.expensesMinor, 102_015_335);
    assert.equal(
      beforeCategories.categories.reduce((sum, row) => sum + row.amountMinor, 0),
      beforeSummary.expensesMinor,
    );

    const grocery = db
      .prepare(
        `SELECT id, source_id, amount_minor FROM transactions
         WHERE category = 'Groceries' AND kind = 'expense' LIMIT 1`,
      )
      .get() as { id: number; source_id: string; amount_minor: number };

    db.prepare("UPDATE transactions SET category = ?, category_source = 'user' WHERE id = ?").run(
      "Shopping",
      grocery.id,
    );
    db.prepare("INSERT INTO category_overrides (source_id, category, updated_at) VALUES (?, ?, ?)").run(
      grocery.source_id,
      "Shopping",
      new Date().toISOString(),
    );
    runImport(db, { bankPath: BANK_CSV_PATH, cardPath: CARD_JSON_PATH });

    const afterSummary = getSummary(db);
    const afterCategories = getExpensesByCategory(db);
    const groceriesBefore = beforeCategories.categories.find((row) => row.category === "Groceries")?.amountMinor ?? 0;
    const groceriesAfter = afterCategories.categories.find((row) => row.category === "Groceries")?.amountMinor ?? 0;
    const shoppingBefore = beforeCategories.categories.find((row) => row.category === "Shopping")?.amountMinor ?? 0;
    const shoppingAfter = afterCategories.categories.find((row) => row.category === "Shopping")?.amountMinor ?? 0;

    assert.equal(afterSummary.incomeMinor, beforeSummary.incomeMinor);
    assert.equal(afterSummary.expensesMinor, beforeSummary.expensesMinor);
    assert.equal(groceriesAfter, groceriesBefore - grocery.amount_minor);
    assert.equal(shoppingAfter, shoppingBefore + grocery.amount_minor);
  });
});

describe("dashboard account and date filters", () => {
  it("keeps Phase C totals when all accounts and the assignment window are selected", () => {
    const db = openMemoryDb();
    runImport(db, { bankPath: BANK_CSV_PATH, cardPath: CARD_JSON_PATH });
    const summary = getSummary(db, {
      from: "2025-12-01",
      to: "2026-11-30",
      account: "all",
    });
    const categories = getExpensesByCategory(db, {
      from: "2025-12-01",
      to: "2026-11-30",
      account: "all",
    });
    assert.equal(summary.incomeMinor, 111_797_900);
    assert.equal(summary.expensesMinor, 102_015_335);
    assert.equal(summary.netMinor, 9_782_565);
    assert.equal(summary.byMonth.length, 12);
    assert.equal(categories.expensesMinor, summary.expensesMinor);
  });

  it("splits totals by account and still uses integer paise", () => {
    const db = openMemoryDb();
    runImport(db, { bankPath: BANK_CSV_PATH, cardPath: CARD_JSON_PATH });
    const all = getSummary(db, { account: "all" });
    const bank = getSummary(db, { account: "bank" });
    const card = getSummary(db, { account: "card" });
    assert.ok(bank.expensesMinor > 0);
    assert.ok(card.expensesMinor > 0);
    assert.equal(bank.incomeMinor + card.incomeMinor, all.incomeMinor);
    assert.equal(bank.expensesMinor + card.expensesMinor, all.expensesMinor);
    assert.notEqual(bank.expensesMinor, all.expensesMinor);
    assert.equal(card.incomeMinor, 0);
  });

  it("narrows monthly buckets to a custom date range", () => {
    const db = openMemoryDb();
    runImport(db, { bankPath: BANK_CSV_PATH, cardPath: CARD_JSON_PATH });
    const may = getSummary(db, { from: "2026-05-01", to: "2026-05-31", account: "all" });
    assert.equal(may.from, "2026-05-01");
    assert.equal(may.to, "2026-05-31");
    assert.equal(may.byMonth.length, 1);
    assert.equal(may.byMonth[0]?.month, "2026-05");
    assert.equal(may.byMonth[0]?.incomeMinor, may.incomeMinor);
    assert.equal(may.byMonth[0]?.expensesMinor, may.expensesMinor);
  });
});
