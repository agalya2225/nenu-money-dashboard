import type { DatabaseSync } from "node:sqlite";
import type { AccountFilter, DashboardFilter } from "../query/filters.ts";
import { dashboardWhere } from "../query/filters.ts";
import { SUMMARY_END_DATE, SUMMARY_START_DATE } from "../config.ts";

export type MonthTotals = {
  month: string;
  incomeMinor: number;
  expensesMinor: number;
  netMinor: number;
};

export type Summary = {
  from: string;
  to: string;
  account: AccountFilter;
  incomeMinor: number;
  expensesMinor: number;
  netMinor: number;
  byMonth: MonthTotals[];
};

type KindSumRow = {
  income: number | bigint | null;
  spend: number | bigint | null;
  refunds: number | bigint | null;
};

type MonthRow = {
  month: string;
  income: number | bigint | null;
  spend: number | bigint | null;
  refunds: number | bigint | null;
};

function asInt(value: number | bigint | null | undefined): number {
  if (value == null) {
    return 0;
  }
  return typeof value === "bigint" ? Number(value) : value;
}

export function monthsInRange(fromDate: string, toDate: string): string[] {
  const fromMonth = fromDate.slice(0, 7);
  const toMonth = toDate.slice(0, 7);
  let year = Number(fromMonth.slice(0, 4));
  let month = Number(fromMonth.slice(5, 7));
  const endYear = Number(toMonth.slice(0, 4));
  const endMonth = Number(toMonth.slice(5, 7));

  const months: string[] = [];
  while (year < endYear || (year === endYear && month <= endMonth)) {
    months.push(`${year}-${String(month).padStart(2, "0")}`);
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }
  return months;
}

/**
 * Income = kind income.
 * Expenses = kind expense + fee − refund.
 * Transfers are omitted from both.
 */
export function getSummary(
  db: DatabaseSync,
  range: Partial<DashboardFilter> = {},
): Summary {
  const filter: DashboardFilter = {
    from: range.from ?? SUMMARY_START_DATE,
    to: range.to ?? SUMMARY_END_DATE,
    account: range.account ?? "all",
  };
  const where = dashboardWhere(filter);

  const totals = db
    .prepare(
      `SELECT
         COALESCE(SUM(CASE WHEN kind = 'income' THEN amount_minor ELSE 0 END), 0) AS income,
         COALESCE(SUM(CASE WHEN kind IN ('expense', 'fee') THEN amount_minor ELSE 0 END), 0) AS spend,
         COALESCE(SUM(CASE WHEN kind = 'refund' THEN amount_minor ELSE 0 END), 0) AS refunds
       FROM transactions
       WHERE ${where.sql}`,
    )
    .get(...where.params) as KindSumRow;

  const incomeMinor = asInt(totals.income);
  const expensesMinor = asInt(totals.spend) - asInt(totals.refunds);
  const netMinor = incomeMinor - expensesMinor;

  const grouped = db
    .prepare(
      `SELECT
         substr(posted_on, 1, 7) AS month,
         COALESCE(SUM(CASE WHEN kind = 'income' THEN amount_minor ELSE 0 END), 0) AS income,
         COALESCE(SUM(CASE WHEN kind IN ('expense', 'fee') THEN amount_minor ELSE 0 END), 0) AS spend,
         COALESCE(SUM(CASE WHEN kind = 'refund' THEN amount_minor ELSE 0 END), 0) AS refunds
       FROM transactions
       WHERE ${where.sql}
       GROUP BY substr(posted_on, 1, 7)`,
    )
    .all(...where.params) as MonthRow[];

  const byPostedMonth = new Map(
    grouped.map((row) => [
      row.month,
      {
        incomeMinor: asInt(row.income),
        expensesMinor: asInt(row.spend) - asInt(row.refunds),
      },
    ]),
  );

  const byMonth = monthsInRange(filter.from, filter.to).map((month) => {
    const found = byPostedMonth.get(month) ?? { incomeMinor: 0, expensesMinor: 0 };
    return {
      month,
      incomeMinor: found.incomeMinor,
      expensesMinor: found.expensesMinor,
      netMinor: found.incomeMinor - found.expensesMinor,
    };
  });

  return {
    from: filter.from,
    to: filter.to,
    account: filter.account,
    incomeMinor,
    expensesMinor,
    netMinor,
    byMonth,
  };
}

export type CategoryExpense = {
  category: string;
  amountMinor: number;
  shareBps: number;
};

export type CategorySummary = {
  from: string;
  to: string;
  account: AccountFilter;
  expensesMinor: number;
  categories: CategoryExpense[];
};

type CategoryRow = {
  category: string;
  amount: number | bigint | null;
};

export function getExpensesByCategory(
  db: DatabaseSync,
  range: Partial<DashboardFilter> = {},
): CategorySummary {
  const filter: DashboardFilter = {
    from: range.from ?? SUMMARY_START_DATE,
    to: range.to ?? SUMMARY_END_DATE,
    account: range.account ?? "all",
  };
  const totals = getSummary(db, filter);
  const where = dashboardWhere(filter);

  const rows = db
    .prepare(
      `SELECT
         category,
         COALESCE(SUM(CASE WHEN kind IN ('expense', 'fee') THEN amount_minor ELSE 0 END), 0)
           - COALESCE(SUM(CASE WHEN kind = 'refund' THEN amount_minor ELSE 0 END), 0) AS amount
       FROM transactions
       WHERE ${where.sql}
         AND kind IN ('expense', 'fee', 'refund')
       GROUP BY category
       HAVING amount != 0
       ORDER BY amount DESC, category ASC`,
    )
    .all(...where.params) as CategoryRow[];

  const categories = rows.map((row) => {
    const amountMinor = asInt(row.amount);
    const shareBps =
      totals.expensesMinor === 0
        ? 0
        : Math.round((amountMinor * 10_000) / totals.expensesMinor);
    return {
      category: row.category,
      amountMinor,
      shareBps,
    };
  });

  return {
    from: filter.from,
    to: filter.to,
    account: filter.account,
    expensesMinor: totals.expensesMinor,
    categories,
  };
}
