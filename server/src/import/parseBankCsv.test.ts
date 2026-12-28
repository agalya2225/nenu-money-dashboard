import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseBankCsv, parseBankDate } from "./parseBankCsv.ts";

const fixture = `Txn Date,Value Date,Description,Ref No,Debit,Credit,Balance
01/12/2025,01/12/2025,NEFT CR-EXAMPLE SOFTWARE PVT LTD-SALARY DEC 2025-N1,1,,"85,000.00","85,000.00"
31/02/2026,01/03/2026,POS 459100XXXXXX1234 METRO RAIL RECHARGE,2,500.00,,"84,500.00"
03/07/2026,03/07/2026,UPI-Tea Point-teapoint@okbank-1,3,--,,"84,405.00"
11/05/2026,11/05/2026,POS 459100XXXXXX1234 P FRIEND,4,"2,500.00",,"81,905.00"
11/05/2026,11/05/2026,POS 459100XXXXXX1234 P FRIEND,4,"2,500.00",,"81,905.00"
15/12/2025,15/12/2025,BILLPAY DR-MTB CREDIT CARD XX7788,5,"1,000.00",,"80,905.00"
,,TOTAL,,"4,000.00","85,000.00","80,905.00"
`;

describe("parseBankDate", () => {
  it("accepts real calendar days and rejects 31 Feb", () => {
    assert.equal(parseBankDate("01/12/2025"), "2025-12-01");
    assert.equal(parseBankDate("31/02/2026"), null);
    assert.equal(parseBankDate("01/03/2026"), "2026-03-01");
  });
});

describe("parseBankCsv", () => {
  it("skips the TOTAL footer and records it as an issue", () => {
    const result = parseBankCsv(fixture);
    assert.equal(result.transactions.some((row) => row.description === "TOTAL"), false);
    assert.equal(result.issues.some((issue) => issue.reason === "summary_row"), true);
  });

  it("keeps the invalid-date row using the value date", () => {
    const result = parseBankCsv(fixture);
    const metro = result.transactions.find((row) => row.description.includes("METRO"));
    assert.ok(metro);
    assert.equal(metro.postedOn, "2026-03-01");
    assert.match(metro.importWarning ?? "", /Invalid txn date/);
    assert.equal(result.issues.some((issue) => issue.reason === "invalid_date"), true);
  });

  it("infers a missing debit from the running balance", () => {
    const result = parseBankCsv(fixture);
    const tea = result.transactions.find((row) => row.description.includes("Tea Point"));
    assert.ok(tea);
    assert.equal(tea.amountMinor, 9_500);
    assert.equal(tea.direction, "out");
    assert.equal(result.issues.some((issue) => issue.reason === "inferred_amount"), true);
  });

  it("keeps the first exact duplicate and records the second", () => {
    const result = parseBankCsv(fixture);
    const friends = result.transactions.filter((row) => row.description.includes("P FRIEND"));
    assert.equal(friends.length, 1);
    assert.equal(friends[0].amountMinor, 250_000);
    const dupes = result.issues.filter((issue) => issue.reason === "duplicate");
    assert.equal(dupes.length, 1);
  });

  it("stores salary as integer paise and classifies the card bill as a transfer", () => {
    const result = parseBankCsv(fixture);
    const salary = result.transactions.find((row) => row.description.includes("SALARY"));
    const bill = result.transactions.find((row) => row.description.includes("BILLPAY"));
    assert.equal(salary?.amountMinor, 8_500_000);
    assert.equal(salary?.kind, "income");
    assert.equal(bill?.kind, "transfer");
  });
});
