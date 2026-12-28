import assert from "node:assert/strict";
import fs from "node:fs";
import { describe, it } from "node:test";
import { BANK_CSV_PATH, CARD_JSON_PATH } from "../config.ts";
import { formatImportWarning } from "./formatWarning.ts";
import { parseBankCsv } from "./parseBankCsv.ts";
import { parseCreditCardJson } from "./parseCreditCard.ts";

describe("formatImportWarning", () => {
  it("shows the original invalid date and the value date that was applied", () => {
    const parsed = parseBankCsv(fs.readFileSync(BANK_CSV_PATH, "utf8"));
    const issue = parsed.issues.find((row) => row.reason === "invalid_date");
    assert.ok(issue);
    const warning = formatImportWarning(issue);

    assert.equal(warning.type, "Invalid date");
    assert.equal(warning.originalLabel, "Original date");
    assert.equal(warning.originalValue, "31/02/2026");
    assert.equal(warning.appliedLabel, "Applied date");
    assert.equal(warning.appliedValue, "01/03/2026");
    assert.equal(warning.explanation, "Invalid calendar date; value date was used.");
    assert.equal(warning.sourceFile, "bank-account.csv");
    assert.equal(warning.location, "CSV line 117");
    assert.equal(warning.imported, true);
  });

  it("explains that a missing amount was inferred from the balance change", () => {
    const parsed = parseBankCsv(fs.readFileSync(BANK_CSV_PATH, "utf8"));
    const issue = parsed.issues.find((row) => row.reason === "inferred_amount");
    assert.ok(issue);
    const warning = formatImportWarning(issue);

    assert.equal(warning.type, "Inferred amount");
    assert.equal(warning.originalValue, "--");
    assert.equal(warning.appliedValue, "₹95.00");
    assert.match(warning.explanation, /inferred from the change in running balance/i);
    assert.equal(warning.imported, true);
    assert.equal(warning.location, "CSV line 292");
  });

  it("marks duplicate and TOTAL rows as not imported", () => {
    const bank = parseBankCsv(fs.readFileSync(BANK_CSV_PATH, "utf8"));
    const card = parseCreditCardJson(fs.readFileSync(CARD_JSON_PATH, "utf8"));
    const warnings = [...bank.issues, ...card.issues].map((issue) => formatImportWarning(issue));

    const duplicates = warnings.filter((row) => row.reasonCode === "duplicate");
    const total = warnings.find((row) => row.reasonCode === "summary_row");

    assert.equal(duplicates.length, 3);
    assert.ok(duplicates.every((row) => row.imported === false));
    assert.ok(duplicates.every((row) => row.appliedValue === "No"));
    assert.match(duplicates[0].explanation, /not imported as a transaction/i);

    assert.ok(total);
    assert.equal(total.imported, false);
    assert.equal(total.originalValue, "TOTAL");
    assert.match(total.explanation, /not a transaction/i);
  });
});
