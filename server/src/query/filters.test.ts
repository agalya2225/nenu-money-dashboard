import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  isParseError,
  likePattern,
  parseDashboardFilter,
  parseTransactionQuery,
} from "./filters.ts";

describe("parseDashboardFilter", () => {
  it("defaults to the assignment window and all accounts", () => {
    const filter = parseDashboardFilter({});
    assert.equal(isParseError(filter), false);
    if (isParseError(filter)) {
      return;
    }
    assert.equal(filter.from, "2025-12-01");
    assert.equal(filter.to, "2026-11-30");
    assert.equal(filter.account, "all");
  });

  it("rejects an unknown account", () => {
    const filter = parseDashboardFilter({ account: "wallet" });
    assert.equal(isParseError(filter), true);
  });
});

describe("parseTransactionQuery", () => {
  it("treats blank search as no search", () => {
    const query = parseTransactionQuery({ q: "   " });
    assert.equal(isParseError(query), false);
    if (isParseError(query)) {
      return;
    }
    assert.equal(query.q, "");
  });

  it("rejects an unknown click-through category", () => {
    const query = parseTransactionQuery({ category: "Travel" });
    assert.equal(isParseError(query), true);
  });
});

describe("likePattern", () => {
  it("escapes LIKE wildcards", () => {
    assert.equal(likePattern("%"), "%!%%");
    assert.equal(likePattern("a_b"), "%a!_b%");
  });
});
