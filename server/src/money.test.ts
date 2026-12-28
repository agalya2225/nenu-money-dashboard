import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { absPaise, formatPaiseAsRupees, rupeesStringToPaise } from "./money.ts";

describe("rupeesStringToPaise", () => {
  it("parses Indian-formatted rupees as integer paise", () => {
    assert.equal(rupeesStringToPaise("85,000.00"), 8_500_000);
    assert.equal(rupeesStringToPaise("1,360.90"), 136_090);
    assert.equal(rupeesStringToPaise("17.70"), 1_770);
    assert.equal(rupeesStringToPaise("500.00"), 50_000);
  });

  it("does not use float rounding for two-decimal amounts", () => {
    assert.equal(rupeesStringToPaise("1.10"), 110);
    assert.equal(rupeesStringToPaise("0.01"), 1);
  });

  it("returns null for empty, placeholder, and junk values", () => {
    assert.equal(rupeesStringToPaise(""), null);
    assert.equal(rupeesStringToPaise("--"), null);
    assert.equal(rupeesStringToPaise("abc"), null);
  });

  it("keeps a negative sign when present", () => {
    assert.equal(rupeesStringToPaise("-10.50"), -1_050);
  });
});

describe("absPaise", () => {
  it("turns a signed card amount into a stored positive value", () => {
    assert.equal(absPaise(-3_716_400), 3_716_400);
    assert.equal(absPaise(54_500), 54_500);
  });
});

describe("formatPaiseAsRupees", () => {
  it("formats integer paise without floating-point division of rupees", () => {
    assert.equal(formatPaiseAsRupees(9_500), "₹95.00");
    assert.equal(formatPaiseAsRupees(136_090), "₹1,360.90");
  });
});
