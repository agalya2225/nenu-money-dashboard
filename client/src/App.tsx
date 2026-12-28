import { useEffect, useMemo, useState } from "react";
import {
  fetchCategories,
  fetchCategorySummary,
  fetchImportStatus,
  fetchSummary,
  fetchTransactions,
  patchTransactionCategory,
  type CategorySummaryResponse,
  type ImportStatusResponse,
  type QueryFilters,
  type SummaryResponse,
  type TransactionsResponse,
} from "./api.ts";
import { ActiveFilters } from "./components/ActiveFilters.tsx";
import {
  ASSIGNMENT_FROM,
  ASSIGNMENT_TO,
  DashboardFilters,
  type AccountFilter,
  type PeriodFilter,
} from "./components/DashboardFilters.tsx";
import { ExpenseByCategory } from "./components/ExpenseByCategory.tsx";
import { ImportWarnings } from "./components/ImportWarnings.tsx";
import { MonthlyTotals } from "./components/MonthlyTotals.tsx";
import { PanelSkeleton, StatusBanner, SummarySkeleton } from "./components/StatusBanner.tsx";
import { SummaryCards } from "./components/SummaryCards.tsx";
import { TransactionList } from "./components/TransactionList.tsx";

const PAGE_SIZE = 25;

function scrollToTransactions() {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.getElementById("transaction-list")?.scrollIntoView({
    behavior: reduceMotion ? "auto" : "smooth",
    block: "start",
  });
}

export default function App() {
  const [status, setStatus] = useState<ImportStatusResponse | null>(null);
  const [summary, setSummary] = useState<SummaryResponse | null>(null);
  const [categorySummary, setCategorySummary] = useState<CategorySummaryResponse | null>(null);
  const [categories, setCategories] = useState<string[]>([]);
  const [transactions, setTransactions] = useState<TransactionsResponse | null>(null);
  const [page, setPage] = useState(1);
  const [savingId, setSavingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [listBusy, setListBusy] = useState(false);

  const [account, setAccount] = useState<AccountFilter>("all");
  const [period, setPeriod] = useState<PeriodFilter>("all");
  const [customFrom, setCustomFrom] = useState(ASSIGNMENT_FROM);
  const [customTo, setCustomTo] = useState(ASSIGNMENT_TO);
  const [searchInput, setSearchInput] = useState("");
  const [q, setQ] = useState("");
  const [month, setMonth] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);

  const dashboardFilters = useMemo<QueryFilters>(() => {
    const filters: QueryFilters = { account };
    if (period === "custom") {
      filters.from = customFrom;
      filters.to = customTo;
    }
    return filters;
  }, [account, period, customFrom, customTo]);

  const transactionFilters = useMemo<QueryFilters>(
    () => ({
      ...dashboardFilters,
      q,
      category: categoryFilter,
      month,
      page,
      pageSize: PAGE_SIZE,
    }),
    [dashboardFilters, q, categoryFilter, month, page],
  );

  useEffect(() => {
    const handle = window.setTimeout(() => {
      setQ(searchInput.trim());
    }, 300);
    return () => window.clearTimeout(handle);
  }, [searchInput]);

  useEffect(() => {
    setPage(1);
  }, [account, period, customFrom, customTo, q, month, categoryFilter]);

  useEffect(() => {
    let cancelled = false;
    fetchImportStatus()
      .then((nextStatus) => {
        if (!cancelled) {
          setStatus(nextStatus);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load import status");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [reloadToken]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetchSummary(dashboardFilters),
      fetchCategorySummary(dashboardFilters),
      fetchCategories(),
    ])
      .then(([nextSummary, nextCategorySummary, nextCategories]) => {
        if (!cancelled) {
          setSummary(nextSummary);
          setCategorySummary(nextCategorySummary);
          setCategories(nextCategories.categories);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load summary from the API");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [dashboardFilters, reloadToken]);

  useEffect(() => {
    let cancelled = false;
    setListBusy(true);
    fetchTransactions(transactionFilters)
      .then((nextTransactions) => {
        if (!cancelled) {
          setTransactions(nextTransactions);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load transactions from the API");
        }
      })
      .finally(() => {
        if (!cancelled) {
          setListBusy(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [transactionFilters, reloadToken]);

  const retry = () => {
    setError(null);
    setReloadToken((token) => token + 1);
  };

  const handleCategoryChange = async (id: number, category: string) => {
    setSavingId(id);
    setError(null);
    try {
      await patchTransactionCategory(id, category);
      const [nextSummary, nextCategorySummary, nextTransactions] = await Promise.all([
        fetchSummary(dashboardFilters),
        fetchCategorySummary(dashboardFilters),
        fetchTransactions(transactionFilters),
      ]);
      setSummary(nextSummary);
      setCategorySummary(nextCategorySummary);
      setTransactions(nextTransactions);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not save category");
    } finally {
      setSavingId(null);
    }
  };

  const handleMonthSelect = (nextMonth: string) => {
    setMonth((current) => (current === nextMonth ? null : nextMonth));
    scrollToTransactions();
  };

  const handleCategorySelect = (nextCategory: string) => {
    setCategoryFilter((current) => (current === nextCategory ? null : nextCategory));
    scrollToTransactions();
  };

  const clearAllFilters = () => {
    setAccount("all");
    setPeriod("all");
    setCustomFrom(ASSIGNMENT_FROM);
    setCustomTo(ASSIGNMENT_TO);
    setSearchInput("");
    setQ("");
    setMonth(null);
    setCategoryFilter(null);
    setPage(1);
  };

  const hasListFilters =
    account !== "all" ||
    period === "custom" ||
    q !== "" ||
    month != null ||
    categoryFilter != null;

  const warnings = status?.lastRun?.warnings ?? [];
  const lastLoad = status?.lastRun?.finishedAt ?? status?.lastRun?.startedAt;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <a className="skip-link" href="#transaction-list">
        Skip to transactions
      </a>

      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
          <p className="text-sm font-medium text-slate-500">Nenu · Money Dashboard</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">Money dashboard</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600 sm:text-base">
            Totals are calculated on the server in paise.
            {typeof status?.transactionCount === "number"
              ? ` ${status.transactionCount} transactions loaded.`
              : ""}
            {lastLoad ? ` Last import ${new Date(lastLoad).toLocaleString()}.` : ""}
          </p>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        {error ? (
          <div className="mb-6">
            <StatusBanner
              tone="error"
              title="Could not load some dashboard data"
              actionLabel="Try again"
              onAction={retry}
            >
              {error}
            </StatusBanner>
          </div>
        ) : null}

        <div className="space-y-6 sm:space-y-8">
          <DashboardFilters
            account={account}
            period={period}
            customFrom={customFrom}
            customTo={customTo}
            search={searchInput}
            onAccountChange={setAccount}
            onPeriodChange={setPeriod}
            onCustomFromChange={(next) => {
              if (next) {
                setCustomFrom(next);
              }
            }}
            onCustomToChange={(next) => {
              if (next) {
                setCustomTo(next);
              }
            }}
            onSearchChange={setSearchInput}
          />

          <ActiveFilters
            account={account}
            period={period}
            customFrom={customFrom}
            customTo={customTo}
            search={searchInput}
            month={month}
            category={categoryFilter}
            onClearAccount={() => setAccount("all")}
            onClearPeriod={() => setPeriod("all")}
            onClearSearch={() => {
              setSearchInput("");
              setQ("");
            }}
            onClearMonth={() => setMonth(null)}
            onClearCategory={() => setCategoryFilter(null)}
            onClearAll={clearAllFilters}
          />

          {summary ? (
            <>
              <SummaryCards summary={summary} />
              <MonthlyTotals
                months={summary.byMonth}
                selectedMonth={month}
                onMonthSelect={handleMonthSelect}
              />
            </>
          ) : error ? (
            <StatusBanner tone="error" title="Summary is unavailable">
              Use Try again above after the API is reachable.
            </StatusBanner>
          ) : (
            <SummarySkeleton />
          )}

          {categorySummary ? (
            <ExpenseByCategory
              summary={categorySummary}
              selectedCategory={categoryFilter}
              onCategorySelect={handleCategorySelect}
            />
          ) : error ? (
            <StatusBanner tone="error" title="Category totals are unavailable" />
          ) : (
            <PanelSkeleton label="Loading category totals" />
          )}

          <ImportWarnings warnings={warnings} loading={status == null && error == null} />

          {transactions ? (
            <TransactionList
              items={transactions.items}
              page={transactions.page}
              total={transactions.total}
              totalPages={transactions.totalPages}
              pageSize={transactions.pageSize}
              categories={categories}
              savingId={savingId}
              hasActiveFilters={hasListFilters}
              busy={listBusy}
              onPageChange={setPage}
              onCategoryChange={handleCategoryChange}
            />
          ) : error ? (
            <StatusBanner
              tone="error"
              title="Transactions are unavailable"
              actionLabel="Try again"
              onAction={retry}
            />
          ) : (
            <PanelSkeleton label="Loading transactions" />
          )}
        </div>
      </main>
    </div>
  );
}
