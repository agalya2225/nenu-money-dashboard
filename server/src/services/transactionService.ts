import type { DatabaseSync } from "node:sqlite";
import type { TransactionQuery } from "../query/filters.ts";
import { transactionWhere } from "../query/filters.ts";

export type TransactionItem = {
  id: number;
  source: string;
  accountId: string;
  postedOn: string;
  postedAt: string | null;
  description: string;
  counterparty: string | null;
  amountMinor: number;
  direction: string;
  kind: string;
  category: string;
  categorySource: string;
  importWarning: string | null;
};

export type TransactionList = {
  items: TransactionItem[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  filters: {
    from: string;
    to: string;
    account: string;
    q: string;
    category: string | null;
    month: string | null;
  };
};

type TransactionRow = {
  id: number;
  source: string;
  account_id: string;
  posted_on: string;
  posted_at: string | null;
  description: string;
  counterparty: string | null;
  amount_minor: number;
  direction: string;
  kind: string;
  category: string;
  category_source: string;
  import_warning: string | null;
};

function toItem(row: TransactionRow): TransactionItem {
  return {
    id: row.id,
    source: row.source,
    accountId: row.account_id,
    postedOn: row.posted_on,
    postedAt: row.posted_at,
    description: row.description,
    counterparty: row.counterparty,
    amountMinor: row.amount_minor,
    direction: row.direction,
    kind: row.kind,
    category: row.category,
    categorySource: row.category_source,
    importWarning: row.import_warning,
  };
}

export function listTransactions(db: DatabaseSync, query: TransactionQuery): TransactionList {
  const { sql, params } = transactionWhere(query);
  const offset = (query.page - 1) * query.pageSize;

  const countRow = db
    .prepare(`SELECT COUNT(*) AS count FROM transactions WHERE ${sql}`)
    .get(...params) as { count: number };

  const rows = db
    .prepare(
      `SELECT id, source, account_id, posted_on, posted_at, description, counterparty,
              amount_minor, direction, kind, category, category_source, import_warning
       FROM transactions
       WHERE ${sql}
       ORDER BY posted_on DESC, id DESC
       LIMIT ? OFFSET ?`,
    )
    .all(...params, query.pageSize, offset) as TransactionRow[];

  const total = Number(countRow.count);
  return {
    items: rows.map(toItem),
    page: query.page,
    pageSize: query.pageSize,
    total,
    totalPages: Math.ceil(total / query.pageSize) || 0,
    filters: {
      from: query.from,
      to: query.to,
      account: query.account,
      q: query.q,
      category: query.category,
      month: query.month,
    },
  };
}
