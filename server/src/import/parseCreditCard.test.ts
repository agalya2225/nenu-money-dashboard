import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseCreditCardJson } from "./parseCreditCard.ts";

const fixture = JSON.stringify({
  card: { name: "Test", last4: "7788", currency: "INR" },
  transactions: [
    {
      id: "ctx_charge",
      posted_at: "2026-08-01T20:26:18+05:30",
      merchant: "CINEPLEX MOVIES",
      amount_minor: 49400,
      type: "charge",
      label: "ENTERTAINMENT",
    },
    {
      id: "ctx_charge",
      posted_at: "2026-08-01T20:26:18+05:30",
      merchant: "CINEPLEX MOVIES",
      amount_minor: 49400,
      type: "charge",
      label: "ENTERTAINMENT",
    },
    {
      id: "ctx_refund",
      posted_at: "2026-11-27T15:37:00+05:30",
      merchant: "STYLE STREET",
      amount_minor: -371400,
      type: "refund",
      label: "SHOPPING",
    },
    {
      id: "ctx_pay",
      posted_at: "2026-11-15T21:03:07+05:30",
      merchant: "PAYMENT RECEIVED - THANK YOU",
      amount_minor: -5655175,
      type: "payment",
      label: null,
    },
    {
      id: "ctx_fee",
      posted_at: "2026-07-02T20:36:16+05:30",
      merchant: "ANNUAL MEMBERSHIP FEE",
      amount_minor: 118000,
      type: "fee",
      label: null,
    },
  ],
});

describe("parseCreditCardJson", () => {
  it("keeps the first duplicate card id and records the second", () => {
    const result = parseCreditCardJson(fixture);
    assert.equal(result.transactions.length, 4);
    assert.equal(result.issues.filter((issue) => issue.reason === "duplicate").length, 1);
    assert.equal(result.transactions.filter((row) => row.sourceId === "card:ctx_charge").length, 1);
  });

  it("stores card amounts as positive paise and uses type for kind", () => {
    const result = parseCreditCardJson(fixture);
    const refund = result.transactions.find((row) => row.sourceId === "card:ctx_refund");
    const payment = result.transactions.find((row) => row.sourceId === "card:ctx_pay");
    const fee = result.transactions.find((row) => row.sourceId === "card:ctx_fee");

    assert.equal(refund?.amountMinor, 371_400);
    assert.equal(refund?.direction, "in");
    assert.equal(refund?.kind, "refund");
    assert.equal(payment?.kind, "transfer");
    assert.equal(payment?.direction, "in");
    assert.equal(fee?.kind, "fee");
    assert.equal(fee?.direction, "out");
  });

  it("uses the IST calendar date from posted_at, not a UTC conversion", () => {
    const result = parseCreditCardJson(fixture);
    const charge = result.transactions.find((row) => row.sourceId === "card:ctx_charge");
    assert.equal(charge?.postedOn, "2026-08-01");
  });
});
