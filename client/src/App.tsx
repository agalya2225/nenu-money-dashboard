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
import { MenuIcon } from "./components/Icons.tsx";
import { ImportWarnings } from "./components/ImportWarnings.tsx";
import { MonthlyTotals } from "./components/MonthlyTotals.tsx";
import { Sidebar, type SectionId } from "./components/Sidebar.tsx";
import { PanelSkeleton, StatusBanner, SummarySkeleton } from "./components/StatusBanner.tsx";
import { SummaryCards } from "./components/SummaryCards.tsx";
import { TransactionList } from "./components/TransactionList.tsx";

const PAGE_SIZE = 25;
const SECTION_IDS: SectionId[] = ["overview", "analytics", "transactions", "warnings"];

function scrollToSection(id: string) {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.getElementById(id)?.scrollIntoView({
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
  const [navOpen, setNavOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<SectionId>("overview");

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

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setNavOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const nodes = SECTION_IDS.map((id) => document.getElementById(id)).filter(
      (node): node is HTMLElement => node != null,
    );
    if (nodes.length === 0) {
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        const id = visible?.target.id;
        if (id === "overview" || id === "analytics" || id === "transactions" || id === "warnings") {
          setActiveSection(id);
        }
      },
      { rootMargin: "-20% 0px -55% 0px", threshold: [0.15, 0.35, 0.6] },
    );
    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [summary, categorySummary, transactions, status]);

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
    scrollToSection("transactions");
  };

  const handleCategorySelect = (nextCategory: string) => {
    setCategoryFilter((current) => (current === nextCategory ? null : nextCategory));
    scrollToSection("transactions");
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
  const transactionCount =
    typeof status?.transactionCount === "number" ? status.transactionCount : null;

  const goTo = (id: SectionId) => {
    setActiveSection(id);
    setNavOpen(false);
    scrollToSection(id);
  };

  return (
    <div className="app-shell">
      <a className="skip-link" href="#transactions">
        Skip to transactions
      </a>

      {navOpen ? (
        <button
          type="button"
          className="nav-backdrop"
          aria-label="Close menu"
          onClick={() => setNavOpen(false)}
        />
      ) : null}

      <Sidebar
        open={navOpen}
        active={activeSection}
        warningCount={warnings.length}
        onNavigate={goTo}
        onClose={() => setNavOpen(false)}
      />

      <div className="min-w-0">
        <header className="topbar">
          <button
            type="button"
            className="btn h-11 w-11 min-w-11 p-0 lg:hidden"
            aria-label="Open menu"
            aria-expanded={navOpen}
            onClick={() => setNavOpen(true)}
          >
            <MenuIcon className="h-5 w-5" />
          </button>

          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold tracking-[0.14em] text-[var(--muted)] uppercase">
              Overview
            </p>
            <h1 className="text-xl font-semibold tracking-tight text-white sm:text-2xl">
              Money dashboard
            </h1>
          </div>

          <dl className="grid w-full grid-cols-1 gap-2 sm:w-auto sm:grid-cols-2">
            <div className="rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2">
              <dt className="text-[10px] font-semibold tracking-[0.08em] text-[var(--muted)] uppercase">
                Last import
              </dt>
              <dd className="mt-0.5 text-sm font-medium text-white">
                {lastLoad ? new Date(lastLoad).toLocaleString() : "—"}
              </dd>
            </div>
            <div className="rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2">
              <dt className="text-[10px] font-semibold tracking-[0.08em] text-[var(--muted)] uppercase">
                Loaded
              </dt>
              <dd className="mt-0.5 text-sm font-medium tabular-nums text-white">
                {transactionCount == null ? "—" : `${transactionCount.toLocaleString()} txns`}
              </dd>
            </div>
          </dl>
        </header>

        <main className="content">
          {error ? (
            <StatusBanner
              tone="error"
              title="Could not load some dashboard data"
              actionLabel="Try again"
              onAction={retry}
            >
              {error}
            </StatusBanner>
          ) : null}

          <div id="overview" className="anchor-section grid gap-4">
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
              <SummaryCards summary={summary} transactionCount={transactionCount} />
            ) : error ? (
              <StatusBanner tone="error" title="Summary is unavailable">
                Use Try again above after the API is reachable.
              </StatusBanner>
            ) : (
              <SummarySkeleton />
            )}
          </div>

          <div
            id="analytics"
            className="anchor-section grid gap-4 xl:grid-cols-5 xl:items-start"
          >
            <div className="min-w-0 xl:col-span-3">
              {summary ? (
                <MonthlyTotals
                  months={summary.byMonth}
                  selectedMonth={month}
                  onMonthSelect={handleMonthSelect}
                />
              ) : error ? (
                <StatusBanner tone="error" title="Monthly totals are unavailable" />
              ) : (
                <PanelSkeleton label="Loading monthly totals" />
              )}
            </div>
            <div className="min-w-0 xl:col-span-2">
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
            </div>
          </div>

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

          <ImportWarnings warnings={warnings} loading={status == null && error == null} />
        </main>
      </div>
    </div>
  );
}
