import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { classifyBankKind, classifyCardKind } from "./classifyKind.ts";

describe("classifyBankKind", () => {
  it("counts salary, bonus and interest as income", () => {
    assert.equal(
      classifyBankKind("NEFT CR-EXAMPLE SOFTWARE PVT LTD-SALARY DEC 2025-N1", "in"),
      "income",
    );
    assert.equal(
      classifyBankKind("NEFT CR-EXAMPLE SOFTWARE PVT LTD-ANNUAL BONUS-N2", "in"),
      "income",
    );
    assert.equal(classifyBankKind("INTEREST CREDIT", "in"), "income");
  });

  it("treats card bill, own-account, SIP, ATM and Payzip as transfers", () => {
    assert.equal(classifyBankKind("BILLPAY DR-MTB CREDIT CARD XX7788", "out"), "transfer");
    assert.equal(classifyBankKind("TRF TO OWN A/C XX5521", "out"), "transfer");
    assert.equal(classifyBankKind("TRF FROM OWN A/C XX5521", "in"), "transfer");
    assert.equal(classifyBankKind("ACH D- INDEXGROW MUTUAL FUND-SIP-00998877", "out"), "transfer");
    assert.equal(classifyBankKind("ATM WDL 007731 LAKE VIEW", "out"), "transfer");
    assert.equal(
      classifyBankKind("UPI/DR/1/PAYZIP WALLET/payzip/Add money", "out"),
      "transfer",
    );
  });

  it("treats failed UPI reversals and merchant credits as refunds", () => {
    assert.equal(
      classifyBankKind("REV-UPI/436896166284/FUEL STATION 21/PAYMENT FAILED", "in"),
      "refund",
    );
    assert.equal(classifyBankKind("UPI/CR/974751515625/BOOK HOUSE/yespay/NA", "in"), "refund");
  });

  it("does not count friend credits as income", () => {
    assert.equal(classifyBankKind("UPI-K COLLEAGUE-kcolleague@okbank-1", "in"), "transfer");
    assert.equal(classifyBankKind("UPI/CR/1/P FRIEND/okbank/dinner", "in"), "transfer");
  });

  it("counts everyday outbound spend as expense", () => {
    assert.equal(classifyBankKind("UPI-TEA POINT-teapoint@okbank-1", "out"), "expense");
    assert.equal(classifyBankKind("IMPS-1-R LANDLORD-RENT DEC 2025", "out"), "expense");
    assert.equal(classifyBankKind("ACH D- SECURE LIFE INSURANCE-POLICY 551020", "out"), "expense");
  });
});

describe("classifyCardKind", () => {
  it("maps card types to kind", () => {
    assert.equal(classifyCardKind("charge"), "expense");
    assert.equal(classifyCardKind("refund"), "refund");
    assert.equal(classifyCardKind("payment"), "transfer");
    assert.equal(classifyCardKind("fee"), "fee");
  });
});
