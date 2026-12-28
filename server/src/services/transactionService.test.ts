import assert from "node:assert/strict";
import fs from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { afterEach, describe, it } from "node:test";
import { BANK_CSV_PATH, CARD_JSON_PATH, SCHEMA_PATH } from "../config.ts";
import { runImport } from "../import/runImport.ts";
import { isParseError, parseTransactionQuery } from "../query/filters.ts";
import { listTransactions } from "./transactionService.ts";

const databases: DatabaseSync[] = [];

afterEach(() => {
  while (databases.length > 0) {
    databases.pop()?.close();
  }
});

function openImportedDb() {
  const db = new DatabaseSync(":memory:");
  db.exec(fs.readFileSync(SCHEMA_PATH, "utf8"));
  runImport(db, { bankPath: BANK_CSV_PATH, cardPath: CARD_JSON_PATH });
  databases.push(db);
  return db;
}

function query(params: Record<string, unknown> = {}) {
  const parsed = parseTransactionQuery(params);
  if (isParseError(parsed)) {
    throw new Error(parsed.error);
  }
  return parsed;
}

describe("listTransactions filters", () => {
  it("returns every assignment-window row when no extra filters are set", () => {
    const db = openImportedDb();
    const result = listTransactions(db, query({ pageSize: "100" }));
    assert.equal(result.total, 804);
    assert.equal(result.filters.account, "all");
    assert.equal(result.filters.from, "2025-12-01");
    assert.equal(result.filters.to, "2026-11-30");
  });

  it("filters by account on the server", () => {
    const db = openImportedDb();
    const bank = listTransactions(db, query({ account: "bank", pageSize: "100" }));
    const card = listTransactions(db, query({ account: "card", pageSize: "100" }));
    assert.equal(bank.total, 484);
    assert.equal(card.total, 320);
    assert.ok(bank.items.every((row) => row.accountId === "bank"));
    assert.ok(card.items.every((row) => row.accountId === "card"));
    assert.equal(bank.total + card.total, 804);
  });

  it("filters by inclusive posted_on dates", () => {
    const db = openImportedDb();
    const may = listTransactions(
      db,
      query({ from: "2026-05-01", to: "2026-05-31", pageSize: "100" }),
    );
    assert.ok(may.total > 0);
    assert.ok(may.items.every((row) => row.postedOn.startsWith("2026-05")));
    assert.ok(may.items.every((row) => row.postedOn >= "2026-05-01" && row.postedOn <= "2026-05-31"));
  });

  it("searches description and counterparty, and treats empty search as unfiltered", () => {
    const db = openImportedDb();
    const empty = listTransactions(db, query({ q: "", pageSize: "25" }));
    assert.equal(empty.total, 804);

    const tea = listTransactions(db, query({ q: "TEA POINT", pageSize: "50" }));
    assert.ok(tea.total > 0);
    assert.ok(
      tea.items.every(
        (row) =>
          row.description.toUpperCase().includes("TEA POINT") ||
          row.description.toUpperCase().includes("TEAPOINT") ||
          (row.counterparty ?? "").toUpperCase().includes("TEA POINT"),
      ),
    );

    const none = listTransactions(db, query({ q: "xyzzy-no-such-merchant" }));
    assert.equal(none.total, 0);
    assert.equal(none.items.length, 0);
    assert.equal(none.totalPages, 0);
  });

  it("searches account name together with other filters", () => {
    const db = openImportedDb();
    const cardNamed = listTransactions(
      db,
      query({ q: "Card", from: "2026-11-01", to: "2026-11-30", pageSize: "100" }),
    );
    assert.ok(cardNamed.total > 0);
    assert.ok(cardNamed.items.every((row) => row.accountId === "card" || /card/i.test(row.description)));
  });

  it("applies account, date and search together", () => {
    const db = openImportedDb();
    const combined = listTransactions(
      db,
      query({
        account: "bank",
        from: "2026-01-01",
        to: "2026-01-31",
        q: "FITZONE",
        pageSize: "50",
      }),
    );
    assert.equal(combined.total, 1);
    assert.equal(combined.items[0]?.accountId, "bank");
    assert.ok(combined.items[0]?.postedOn.startsWith("2026-01"));
    assert.match(combined.items[0]?.description ?? "", /FITZONE/i);
  });

  it("paginates inside the filtered set, not the full table", () => {
    const db = openImportedDb();
    const page1 = listTransactions(db, query({ account: "card", page: "1", pageSize: "50" }));
    const page2 = listTransactions(db, query({ account: "card", page: "2", pageSize: "50" }));
    assert.equal(page1.total, 320);
    assert.equal(page1.totalPages, 7);
    assert.equal(page1.items.length, 50);
    assert.equal(page2.items.length, 50);
    const ids = new Set([...page1.items, ...page2.items].map((row) => row.id));
    assert.equal(ids.size, 100);
    assert.ok(page1.items.every((row) => row.accountId === "card"));
    assert.ok(page2.items.every((row) => row.accountId === "card"));
  });

  it("supports monthly click-through via month=", () => {
    const db = openImportedDb();
    const result = listTransactions(db, query({ month: "2026-05", pageSize: "100" }));
    assert.ok(result.total > 0);
    assert.ok(result.items.every((row) => row.postedOn.startsWith("2026-05")));
    assert.equal(result.filters.month, "2026-05");
  });

  it("supports category click-through via category=", () => {
    const db = openImportedDb();
    const result = listTransactions(db, query({ category: "Groceries", pageSize: "100" }));
    assert.ok(result.total > 0);
    assert.ok(result.items.every((row) => row.category === "Groceries"));
    assert.equal(result.filters.category, "Groceries");
  });

  it("keeps month click-through inside a custom date range", () => {
    const db = openImportedDb();
    const result = listTransactions(
      db,
      query({ from: "2026-05-15", to: "2026-05-31", month: "2026-05", pageSize: "100" }),
    );
    assert.ok(result.items.every((row) => row.postedOn >= "2026-05-15"));
  });
});
