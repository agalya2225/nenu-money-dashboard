import assert from "node:assert/strict";
import fs from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { afterEach, describe, it } from "node:test";
import { BANK_CSV_PATH, CARD_JSON_PATH, SCHEMA_PATH } from "../config.ts";
import { applyCategories, categoriseOne, normalizeParty } from "./categorise.ts";
import { runImport } from "./runImport.ts";
import type { ParsedTransaction } from "./types.ts";

const databases: DatabaseSync[] = [];
afterEach(() => {
  while (databases.length > 0) {
    databases.pop()?.close();
  }
});

function tx(partial: Partial<ParsedTransaction> & Pick<ParsedTransaction, "description" | "kind">): ParsedTransaction {
  return {
    source: "bank",
    sourceId: partial.sourceId ?? `test-${partial.description}`,
    accountId: "bank",
    postedOn: "2026-05-01",
    postedAt: null,
    counterparty: null,
    amountMinor: 10000,
    direction: partial.kind === "income" || partial.kind === "refund" ? "in" : "out",
    category: "Other",
    categorySource: "rule",
    importWarning: null,
    raw: {},
    ...partial,
  };
}

describe("categoriseOne", () => {
  it("puts salary and bonus in Salary, but not interest or friend credits", () => {
    assert.equal(
      categoriseOne(tx({ description: "NEFT CR-EXAMPLE SOFTWARE PVT LTD-SALARY MAY 2026", kind: "income" }))
        .category,
      "Salary",
    );
    assert.equal(
      categoriseOne(tx({ description: "NEFT CR-EXAMPLE SOFTWARE PVT LTD-ANNUAL BONUS", kind: "income" }))
        .category,
      "Salary",
    );
    assert.equal(categoriseOne(tx({ description: "INTEREST CREDIT", kind: "income" })).category, "Other");
    assert.equal(
      categoriseOne(tx({ description: "UPI/CR/1/P FRIEND/okbank/dinner", kind: "transfer" })).category,
      "Transfers",
    );
  });

  it("keeps money-movement rows in Transfers, and SIP in Investments", () => {
    assert.equal(
      categoriseOne(tx({ description: "BILLPAY DR-MTB CREDIT CARD XX7788", kind: "transfer" })).category,
      "Transfers",
    );
    assert.equal(
      categoriseOne(
        tx({
          description: "PAYMENT RECEIVED - THANK YOU",
          kind: "transfer",
          source: "card",
          accountId: "card",
        }),
      ).category,
      "Transfers",
    );
    assert.equal(categoriseOne(tx({ description: "ATM WDL 007731 LAKE VIEW", kind: "transfer" })).category, "Transfers");
    assert.equal(
      categoriseOne(tx({ description: "ACH D- INDEXGROW MUTUAL FUND-SIP-00998877", kind: "transfer" })).category,
      "Investments",
    );
  });

  it("maps everyday spend from description keywords", () => {
    assert.equal(categoriseOne(tx({ description: "UPI-TEA POINT-teapoint@okbank-1", kind: "expense" })).category, "Food & Dining");
    assert.equal(categoriseOne(tx({ description: "UPI/DR/1/FRESH MART/okbank/groceries", kind: "expense" })).category, "Groceries");
    assert.equal(categoriseOne(tx({ description: "UPI-METRO RAIL RECHARGE-metro@okbank-1", kind: "expense" })).category, "Transport");
    assert.equal(categoriseOne(tx({ description: "IMPS-1-R LANDLORD-RENT MAY 2026", kind: "expense" })).category, "Bills & Utilities");
    assert.equal(categoriseOne(tx({ description: "UPI-PHARMACY PLUS-pharmacy@okbank-1", kind: "expense" })).category, "Healthcare");
    assert.equal(categoriseOne(tx({ description: "UPI-FITZONE GYM-gym@okbank-1", kind: "expense" })).category, "Personal Care");
    assert.equal(categoriseOne(tx({ description: "SMS ALERT CHARGES INCL GST", kind: "expense" })).category, "Fees & Charges");
  });

  it("uses the card issuer label when it maps to our list", () => {
    const assigned = categoriseOne(
      tx({
        description: "GREEN BOWL",
        kind: "expense",
        source: "card",
        accountId: "card",
        raw: { label: "FOOD_AND_DRINK" },
      }),
    );
    assert.equal(assigned.category, "Food & Dining");
    assert.equal(assigned.categorySource, "card_label");
  });

  it("does not treat an unknown merchant as income just because money came in", () => {
    assert.equal(categoriseOne(tx({ description: "UPI-K COLLEAGUE-kcolleague@okbank-1", kind: "transfer" })).category, "Transfers");
  });

  it("falls back to Other for unknown descriptions", () => {
    assert.equal(categoriseOne(tx({ description: "XYZ UNKNOWN KIOSK 99", kind: "expense" })).category, "Other");
  });

  it("does not invent a Travel category from the issuer TRAVEL label", () => {
    assert.equal(
      categoriseOne(
        tx({
          description: "SKYWAYS AIR",
          kind: "expense",
          source: "card",
          accountId: "card",
          raw: { label: "TRAVEL" },
        }),
      ).category,
      "Other",
    );
  });

  it("puts florist spend in Shopping even when the card label is OTHER", () => {
    assert.equal(
      categoriseOne(
        tx({
          description: "PETAL FLORIST",
          kind: "expense",
          source: "card",
          accountId: "card",
          raw: { label: "OTHER" },
        }),
      ).category,
      "Shopping",
    );
  });

  it("maps card fees to Fees & Charges from kind, not from the description", () => {
    assert.equal(
      categoriseOne(
        tx({
          description: "LATE FEE",
          kind: "fee",
          source: "card",
          accountId: "card",
        }),
      ).category,
      "Fees & Charges",
    );
  });
});

describe("applyCategories refunds", () => {
  it("copies the original purchase category when merchant and amount match", () => {
    const charge = tx({
      description: "STYLE STREET",
      kind: "expense",
      amountMinor: 371400,
      postedOn: "2026-11-18",
      counterparty: "STYLE STREET",
      raw: { label: "SHOPPING" },
      source: "card",
      accountId: "card",
    });
    const refund = tx({
      description: "STYLE STREET",
      kind: "refund",
      amountMinor: 371400,
      postedOn: "2026-11-27",
      counterparty: "STYLE STREET",
      source: "card",
      accountId: "card",
    });
    applyCategories([charge, refund]);
    assert.equal(charge.category, "Shopping");
    assert.equal(refund.category, "Shopping");
  });

  it("matches a Homekart refund to a purchase even when the order suffix differs", () => {
    const charge = tx({
      description: "HOMEKART ONLINE *21904",
      kind: "expense",
      amountMinor: 425200,
      postedOn: "2026-06-20",
      counterparty: "HOMEKART ONLINE *21904",
      raw: { label: "SHOPPING" },
      source: "card",
      accountId: "card",
    });
    const refund = tx({
      description: "HOMEKART ONLINE *81584",
      kind: "refund",
      amountMinor: 425200,
      postedOn: "2026-07-07",
      counterparty: "HOMEKART ONLINE *81584",
      source: "card",
      accountId: "card",
    });
    applyCategories([charge, refund]);
    assert.equal(refund.category, "Shopping");
  });

  it("uses Other when a refund cannot be matched to a purchase", () => {
    const refund = tx({
      description: "SKYWAYS AIR",
      kind: "refund",
      amountMinor: 230000,
      counterparty: "SKYWAYS AIR",
      source: "card",
      accountId: "card",
    });
    applyCategories([refund]);
    assert.equal(refund.category, "Other");
  });
});

describe("normalizeParty", () => {
  it("treats TEAPOINT and TEA POINT as the same merchant", () => {
    assert.equal(normalizeParty("TEAPOINT"), "TEA POINT");
  });

  it("strips Homekart order suffixes so a refund can match a purchase", () => {
    assert.equal(normalizeParty("HOMEKART ONLINE *81584"), normalizeParty("HOMEKART ONLINE *21904"));
  });
});

describe("real-file refund categories", () => {
  it("copies Shopping onto matched card refunds and leaves the unmatched Skyways refund as Other", () => {
    const db = new DatabaseSync(":memory:");
    databases.push(db);
    db.exec(fs.readFileSync(SCHEMA_PATH, "utf8"));
    runImport(db, { bankPath: BANK_CSV_PATH, cardPath: CARD_JSON_PATH });

    const refunds = db
      .prepare(
        `SELECT description, amount_minor, category FROM transactions
         WHERE kind = 'refund' AND source = 'card'
         ORDER BY description, amount_minor`,
      )
      .all() as Array<{ description: string; amount_minor: number; category: string }>;

    const byMerchant = Object.fromEntries(
      refunds.map((row) => [`${row.description}:${row.amount_minor}`, row.category]),
    );
    assert.equal(byMerchant["STYLE STREET:371400"], "Shopping");
    assert.equal(byMerchant["STYLE STREET:234200"], "Shopping");
    assert.equal(byMerchant["HOMEKART ONLINE *21904:425200"], "Shopping");
    assert.equal(byMerchant["SKYWAYS AIR:230000"], "Other");
  });
});

describe("category persistence after re-import", () => {
  it("keeps a user correction when the files are imported again", () => {
    const db = new DatabaseSync(":memory:");
    databases.push(db);
    db.exec(fs.readFileSync(SCHEMA_PATH, "utf8"));
    runImport(db, { bankPath: BANK_CSV_PATH, cardPath: CARD_JSON_PATH });

    const grocery = db
      .prepare("SELECT id, source_id, category FROM transactions WHERE category = 'Groceries' LIMIT 1")
      .get() as { id: number; source_id: string; category: string };
    assert.equal(grocery.category, "Groceries");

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
    const again = db
      .prepare("SELECT category, category_source FROM transactions WHERE source_id = ?")
      .get(grocery.source_id) as { category: string; category_source: string };
    assert.equal(again.category, "Shopping");
    assert.equal(again.category_source, "user");
  });
});
