export type ImportWarning = {
  type: string;
  reasonCode: string;
  sourceFile: string;
  location: string;
  description: string | null;
  originalLabel: string;
  originalValue: string;
  appliedLabel: string;
  appliedValue: string;
  explanation: string;
  imported: boolean;
};

export type ImportStatusResponse = {
  transactionCount: number;
  lastRun: {
    startedAt: string;
    finishedAt: string | null;
    inserted: number;
    updated: number;
    skippedDuplicate: number;
    warnings: ImportWarning[];
  } | null;
};

export type Transaction = {
  id: number;
  source: string;
  accountId: string;
  postedOn: string;
  description: string;
  amountMinor: number;
  direction: "in" | "out";
  kind: string;
  category: string;
  categorySource: "rule" | "card_label" | "user";
  importWarning: string | null;
};

export type TransactionsResponse = {
  items: Transaction[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
};

export type QueryFilters = {
  account?: "all" | "bank" | "card";
  from?: string;
  to?: string;
  q?: string;
  category?: string | null;
  month?: string | null;
  page?: number;
  pageSize?: number;
};

export function buildQuery(filters: QueryFilters): string {
  const params = new URLSearchParams();
  if (filters.account && filters.account !== "all") {
    params.set("account", filters.account);
  }
  if (filters.from) {
    params.set("from", filters.from);
  }
  if (filters.to) {
    params.set("to", filters.to);
  }
  if (filters.q) {
    params.set("q", filters.q);
  }
  if (filters.category) {
    params.set("category", filters.category);
  }
  if (filters.month) {
    params.set("month", filters.month);
  }
  if (filters.page) {
    params.set("page", String(filters.page));
  }
  if (filters.pageSize) {
    params.set("pageSize", String(filters.pageSize));
  }
  const encoded = params.toString();
  return encoded ? `?${encoded}` : "";
}

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(path);
  if (!res.ok) {
    throw new Error(`Request failed (${res.status}) for ${path}`);
  }
  return res.json() as Promise<T>;
}

export function fetchImportStatus() {
  return getJson<ImportStatusResponse>("/api/import/status");
}

export function fetchTransactions(filters: QueryFilters) {
  return getJson<TransactionsResponse>(`/api/transactions${buildQuery(filters)}`);
}

export type MonthTotals = {
  month: string;
  incomeMinor: number;
  expensesMinor: number;
  netMinor: number;
};

export type SummaryResponse = {
  from: string;
  to: string;
  account?: "all" | "bank" | "card";
  incomeMinor: number;
  expensesMinor: number;
  netMinor: number;
  byMonth: MonthTotals[];
};

export function fetchSummary(filters: QueryFilters = {}) {
  return getJson<SummaryResponse>(`/api/summary${buildQuery(filters)}`);
}

export type CategoryExpense = {
  category: string;
  amountMinor: number;
  shareBps: number;
};

export type CategorySummaryResponse = {
  from: string;
  to: string;
  account?: "all" | "bank" | "card";
  expensesMinor: number;
  categories: CategoryExpense[];
};

export function fetchCategorySummary(filters: QueryFilters = {}) {
  return getJson<CategorySummaryResponse>(`/api/summary/categories${buildQuery(filters)}`);
}

export function fetchCategories() {
  return getJson<{ categories: string[] }>("/api/categories");
}

export async function patchTransactionCategory(id: number, category: string): Promise<Transaction> {
  const res = await fetch(`/api/transactions/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ category }),
  });
  if (!res.ok) {
    throw new Error(`Could not update category (${res.status})`);
  }
  const body = (await res.json()) as { transaction: Transaction };
  return body.transaction;
}
