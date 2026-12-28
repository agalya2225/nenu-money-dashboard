import { SUMMARY_END_DATE, SUMMARY_START_DATE } from "../config.ts";
import { isCategory } from "../import/categories.ts";

export type AccountFilter = "all" | "bank" | "card";

export type DashboardFilter = {
  from: string;
  to: string;
  account: AccountFilter;
};

export type TransactionQuery = DashboardFilter & {
  q: string;
  category: string | null;
  month: string | null;
  page: number;
  pageSize: number;
};

export type ParseError = { error: string };

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const YEAR_MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

type QueryBag = Record<string, unknown>;

function queryString(query: QueryBag, key: string): string | undefined {
  const value = query[key];
  if (typeof value === "string") {
    return value;
  }
  if (Array.isArray(value) && typeof value[0] === "string") {
    return value[0];
  }
  return undefined;
}

function queryNumber(query: QueryBag, key: string): number | undefined {
  const raw = queryString(query, key);
  if (raw == null || raw === "") {
    return undefined;
  }
  const n = Number(raw);
  return Number.isInteger(n) ? n : undefined;
}

/**
 * Account + inclusive posted_on window.
 * "All time" is the assignment window, not an unbounded query.
 */
export function parseDashboardFilter(query: QueryBag): DashboardFilter | ParseError {
  const accountRaw = queryString(query, "account") ?? "all";
  if (accountRaw !== "all" && accountRaw !== "bank" && accountRaw !== "card") {
    return { error: "account must be all, bank, or card" };
  }

  const from = queryString(query, "from") ?? SUMMARY_START_DATE;
  const to = queryString(query, "to") ?? SUMMARY_END_DATE;
  if (!ISO_DATE.test(from) || !ISO_DATE.test(to)) {
    return { error: "from and to must be YYYY-MM-DD" };
  }

  return { from, to, account: accountRaw };
}

export function parseTransactionQuery(query: QueryBag): TransactionQuery | ParseError {
  const dashboard = parseDashboardFilter(query);
  if ("error" in dashboard) {
    return dashboard;
  }

  const pageRaw = queryNumber(query, "page");
  const pageSizeRaw = queryNumber(query, "pageSize");
  const page = pageRaw != null && pageRaw > 0 ? pageRaw : 1;
  const pageSize =
    pageSizeRaw != null && pageSizeRaw > 0 ? Math.min(pageSizeRaw, 100) : 50;

  const q = (queryString(query, "q") ?? "").trim();

  const categoryRaw = queryString(query, "category");
  let category: string | null = null;
  if (categoryRaw != null && categoryRaw !== "") {
    if (!isCategory(categoryRaw)) {
      return { error: "Unknown category" };
    }
    category = categoryRaw;
  }

  const monthRaw = queryString(query, "month");
  let month: string | null = null;
  if (monthRaw != null && monthRaw !== "") {
    if (!YEAR_MONTH.test(monthRaw)) {
      return { error: "month must be YYYY-MM" };
    }
    month = monthRaw;
  }

  return { ...dashboard, q, category, month, page, pageSize };
}

export function isParseError(value: DashboardFilter | TransactionQuery | ParseError): value is ParseError {
  return "error" in value;
}

/** Escape LIKE wildcards so a search of "%" does not match every row. */
export function likePattern(value: string): string {
  return `%${value.replaceAll("!", "!!").replaceAll("%", "!%").replaceAll("_", "!_")}%`;
}

export function dashboardWhere(filter: DashboardFilter): { sql: string; params: unknown[] } {
  const clauses = ["posted_on >= ?", "posted_on <= ?"];
  const params: unknown[] = [filter.from, filter.to];
  if (filter.account !== "all") {
    clauses.push("account_id = ?");
    params.push(filter.account);
  }
  return { sql: clauses.join(" AND "), params };
}

/**
 * Transaction list adds search and click-through on top of the dashboard window.
 * Search matches description, counterparty, or account name (bank / card).
 */
export function transactionWhere(filter: TransactionQuery): { sql: string; params: unknown[] } {
  const base = dashboardWhere(filter);
  const clauses = [base.sql];
  const params = [...base.params];

  if (filter.month) {
    clauses.push("substr(posted_on, 1, 7) = ?");
    params.push(filter.month);
  }
  if (filter.category) {
    clauses.push("category = ?");
    params.push(filter.category);
  }
  if (filter.q) {
    const pattern = likePattern(filter.q);
    clauses.push(`(
      description LIKE ? ESCAPE '!' COLLATE NOCASE
      OR IFNULL(counterparty, '') LIKE ? ESCAPE '!' COLLATE NOCASE
      OR account_id LIKE ? ESCAPE '!' COLLATE NOCASE
      OR CASE account_id
           WHEN 'bank' THEN 'Bank'
           WHEN 'card' THEN 'Card'
           ELSE account_id
         END LIKE ? ESCAPE '!' COLLATE NOCASE
    )`);
    params.push(pattern, pattern, pattern, pattern);
  }

  return { sql: clauses.join(" AND "), params };
}
