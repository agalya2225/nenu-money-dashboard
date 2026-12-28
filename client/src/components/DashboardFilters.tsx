export const ASSIGNMENT_FROM = "2025-12-01";
export const ASSIGNMENT_TO = "2026-11-30";

export type AccountFilter = "all" | "bank" | "card";
export type PeriodFilter = "all" | "custom";

type Props = {
  account: AccountFilter;
  period: PeriodFilter;
  customFrom: string;
  customTo: string;
  search: string;
  onAccountChange: (account: AccountFilter) => void;
  onPeriodChange: (period: PeriodFilter) => void;
  onCustomFromChange: (value: string) => void;
  onCustomToChange: (value: string) => void;
  onSearchChange: (value: string) => void;
};

export function DashboardFilters({
  account,
  period,
  customFrom,
  customTo,
  search,
  onAccountChange,
  onPeriodChange,
  onCustomFromChange,
  onCustomToChange,
  onSearchChange,
}: Props) {
  return (
    <section className="panel" aria-labelledby="filters-heading">
      <header className="panel-header">
        <div>
          <h2 id="filters-heading" className="panel-title">
            Filters
          </h2>
          <p className="panel-copy">
            Account and dates apply to the summary, charts, and transaction list. Search only
            filters the transaction list.
          </p>
        </div>
      </header>

      <div className="grid gap-5 px-4 py-5 sm:px-6 lg:grid-cols-3">
        <label>
          <span className="field-label">Account</span>
          <select
            className="field-control"
            value={account}
            onChange={(event) => onAccountChange(event.target.value as AccountFilter)}
          >
            <option value="all">All accounts</option>
            <option value="bank">Bank</option>
            <option value="card">Card</option>
          </select>
        </label>

        <label>
          <span className="field-label">Period</span>
          <select
            className="field-control"
            value={period}
            onChange={(event) => onPeriodChange(event.target.value as PeriodFilter)}
          >
            <option value="all">All time (Dec 2025 – Nov 2026)</option>
            <option value="custom">Custom date range</option>
          </select>
        </label>

        <label>
          <span className="field-label">Search</span>
          <input
            type="search"
            className="field-control"
            placeholder="Description, merchant, bank, or card"
            value={search}
            autoComplete="off"
            enterKeyHint="search"
            onChange={(event) => onSearchChange(event.target.value)}
          />
        </label>
      </div>

      {period === "custom" ? (
        <div className="grid gap-5 border-t border-[var(--line)] px-4 py-5 sm:grid-cols-2 sm:px-6">
          <label>
            <span className="field-label">From</span>
            <input
              type="date"
              className="field-control"
              value={customFrom}
              onChange={(event) => onCustomFromChange(event.target.value)}
            />
          </label>
          <label>
            <span className="field-label">To</span>
            <input
              type="date"
              className="field-control"
              value={customTo}
              onChange={(event) => onCustomToChange(event.target.value)}
            />
          </label>
        </div>
      ) : null}
    </section>
  );
}
